import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

import { build as viteBuild, loadEnv, mergeConfig, type InlineConfig } from "vite";

import {
  addLoadGuard,
  applyIntegrity,
  collectAssets,
  unreachableAssets,
  inlineAssets,
  type AssetRef,
} from "./assets.js";
import { resolveSukuConfig, type ResolvedSukuConfig, type SukuConfig } from "./config.js";
import {
  MANIFEST_VERSION,
  serializeManifest,
  type ManifestEntry,
  type SukuManifest,
} from "./manifest.js";
import { INJECTED_ENV_KEYS, entryHtml, sukuPlugin } from "./plugin.js";
import { validateOutput, type OutputReport } from "./validate.js";

export interface BuildOptions {
  config: SukuConfig;
  root?: string;
  /** Force the mock transport on or off. Above SUKU_MOCK. */
  mock?: boolean;
  scenario?: string;
  /** Run output validation and fail on any problem. */
  validate?: boolean;
  /** Defaults to process.env. */
  env?: Record<string, string | undefined>;
  logger?: (message: string) => void;
}

export interface EntryResult {
  readonly id: string;
  readonly ok: boolean;
  readonly error?: Error;
}

export interface BuildResult {
  readonly manifest: SukuManifest;
  readonly manifestPath: string;
  readonly entries: readonly EntryResult[];
  readonly report?: OutputReport;
}

export class SukuBuildError extends Error {
  override readonly name = "SukuBuildError";
  readonly failures: readonly EntryResult[];

  constructor(message: string, failures: readonly EntryResult[]) {
    super(message);
    this.failures = failures;
  }
}

function parseBoolean(raw: string | undefined): boolean | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim().toLowerCase();
  if (["1", "true", "on", "yes"].includes(value)) return true;
  if (["0", "false", "off", "no"].includes(value)) return false;
  return undefined;
}

/**
 * Build every entry as its own application.
 *
 * One Vite build per entry, each with its own outDir. That is what makes
 * a shared chunk impossible rather than merely unlikely: separate builds
 * have no common graph to hoist into.
 */
export async function buildSuku(options: BuildOptions): Promise<BuildResult> {
  const config = resolveSukuConfig(options.config, { root: options.root, mode: "build" });
  const log = options.logger ?? ((message: string) => console.log(message));

  // Only the documented keys, never the whole environment: a .env file
  // routinely holds credentials, and emitted output is world-readable.
  const loaded = loadEnv("production", config.root, "SUKU_");
  const env = { ...loaded, ...options.env };

  const mock =
    options.mock ??
    parseBoolean(env["SUKU_MOCK"]) ??
    (config.mock.enabled === true ? true : false);
  const scenario = options.scenario ?? env["SUKU_SCENARIO"] ?? config.mock.scenario;

  if (mock && options.validate) {
    throw new SukuBuildError(
      "A mock build cannot pass production validation: it runs on fixtures and " +
        "contains no real transport. Drop --validate, or build without SUKU_MOCK.",
      [],
    );
  }
  if (mock) {
    log(
      "WARNING  This build runs entirely on fixtures and is not a production\n" +
        "         artifact. The manifest is flagged \"mock\": true.",
    );
  }

  const staging = join(config.root, "node_modules", ".suku");
  rmSync(staging, { recursive: true, force: true });

  const results = await Promise.all(
    config.entries.map(async (entry): Promise<EntryResult> => {
      try {
        const entryRoot = join(staging, entry.id);
        mkdirSync(entryRoot, { recursive: true });

        // Relative, so Rollup follows it out of the staging directory
        // without needing a filesystem-absolute URL in the document.
        const scriptSrc = relative(entryRoot, entry.file).split(sep).join("/");
        writeFileSync(
          join(entryRoot, "index.html"),
          entryHtml(entry, scriptSrc.startsWith(".") ? scriptSrc : `./${scriptSrc}`),
        );

        const base = config.assetBaseUrl ? `${config.assetBaseUrl}${entry.id}/` : "./";

        const inline: InlineConfig = mergeConfig(config.vite, {
          configFile: false,
          root: entryRoot,
          base,
          envDir: config.root,
          // Only an explicit public namespace reaches client code.
          // `SUKU_` is this project's own prefix, so a developer will
          // naturally put project values behind it — including secrets.
          // Vite exposes every variable matching the prefix, so using
          // `SUKU_` here would bake `SUKU_API_KEY` into a document that
          // anyone able to read the resource can read. The settings keys
          // are read by tooling and injected as resolved literals via
          // `define`; they are never passed through as environment.
          envPrefix: "SUKU_PUBLIC_",
          // Each tool carries its own copy of what it needs; a shared
          // public directory would be a cross-tool dependency, and a
          // public file cannot be resolved from an inlined document.
          publicDir: false,
          logLevel: "warn",
          plugins: [
            sukuPlugin({
              config,
              entry,
              mock,
              scenario,
              latency: config.mock.latency,
              errorRate: config.mock.errorRate,
              strict: config.mock.strict,
            }),
          ],
          build: {
            outDir: join(config.outDir, entry.dir),
            emptyOutDir: true,
            sourcemap: config.sourcemap,
            assetsDir: "assets",
            rollupOptions: { input: join(entryRoot, "index.html") },
          },
        } satisfies InlineConfig);

        await viteBuild(inline);
        return { id: entry.id, ok: true };
      } catch (cause) {
        return {
          id: entry.id,
          ok: false,
          error: cause instanceof Error ? cause : new Error(String(cause)),
        };
      }
    }),
  );

  const failures = results.filter((result) => !result.ok);
  if (failures.length > 0) {
    // Report every entry that failed, not just the first: with parallel
    // builds the first rejection is a race, not the most useful one.
    const detail = failures
      .map((failure) => `  ${failure.id}: ${failure.error?.message ?? "unknown error"}`)
      .join("\n");
    throw new SukuBuildError(
      `${failures.length} of ${results.length} entries failed to build:\n${detail}`,
      failures,
    );
  }

  const entries: Record<string, ManifestEntry> = {};

  for (const entry of config.entries) {
    const htmlPath = join(config.outDir, entry.dir, "index.html");
    let html = readFileSync(htmlPath, "utf8");

    let assets: AssetRef[] = collectAssets(html, entry.dir, config.outDir, {
      assetBaseUrl: config.assetBaseUrl,
      integrity: config.integrity,
    });

    if (config.assetBaseUrl) {
      // Remote assets can fail in ways the page cannot otherwise show.
      if (config.integrity) html = applyIntegrity(html, assets);
      html = addLoadGuard(html);
      writeFileSync(htmlPath, html);
    }

    if (!config.assetBaseUrl) {
      /*
       * Warn about files nothing can load. The served document is a
       * self-contained string with no directory behind it, so an asset
       * Vite emitted rather than inlined — typically a font or image
       * over `assetsInlineLimit`, referenced from CSS — fetches from a
       * path that does not exist. It fails silently at runtime, which
       * is the worst place to find out.
       */
      const unreachable = unreachableAssets(entry.dir, config.outDir, assets);
      if (unreachable.length > 0) {
        log(
          `\nWarning: ${entry.id} emitted ${unreachable.length} file${
            unreachable.length === 1 ? "" : "s"
          } nothing will load:\n` +
            unreachable.map((path) => `  ${path}`).join("\n") +
            `\n  Without assetBaseUrl the document is inlined, so only the HTML's own ` +
            `scripts and styles travel with it.\n` +
            `  Raise build.assetsInlineLimit in suku.config.ts to inline them, or set ` +
            `assetBaseUrl to serve them.\n`,
        );
      }
    }

    if (config.format === "singlefile") {
      writeFileSync(htmlPath, inlineAssets(html, entry.dir, config.outDir));
      // Nothing remains to load, so the manifest lists nothing to inline.
      assets = [];
    }

    entries[entry.id] = {
      dir: entry.dir,
      file: `${entry.dir}/index.html`,
      resourceUri: entry.resourceUri,
      assets,
    };
  }

  const manifest: SukuManifest = {
    version: MANIFEST_VERSION,
    app: config.name,
    format: config.format,
    assetBaseUrl: config.assetBaseUrl,
    ...(mock ? { mock: true as const } : {}),
    entries,
  };

  const manifestPath = join(config.outDir, "suku-manifest.json");
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, serializeManifest(manifest));

  rmSync(staging, { recursive: true, force: true });

  let report: OutputReport | undefined;
  if (options.validate) {
    report = validateOutput(manifest, config.outDir, { env: INJECTED_ENV_KEYS, loaded });
    log(describeStrategy(config));
    if (!report.ok) {
      throw new SukuBuildError(
        `Output validation failed:\n${report.issues
          .map((issue) => `  ${issue.entry ? `${issue.entry}: ` : ""}${issue.message}`)
          .join("\n")}`,
        [],
      );
    }
  }

  return report
    ? { manifest, manifestPath, entries: results, report }
    : { manifest, manifestPath, entries: results };
}

export function describeStrategy(config: ResolvedSukuConfig): string {
  if (config.format === "singlefile") {
    return "Strategy: single-file — each tool is one self-contained document.";
  }
  if (config.assetBaseUrl) {
    return (
      `Strategy: A — assets served from ${config.assetBaseUrl}\n` +
      `  Integrity: ${config.integrity ? "on" : "off"}\n` +
      `  The origin must send permissive CORS headers for module scripts, and\n` +
      `  the resource CSP must allow it. Publish assets before registering HTML.`
    );
  }
  return (
    "Strategy: B — the server inlines assets when it reads the resource.\n" +
    "  The manifest lists every asset in load order."
  );
}

export function readManifest(outDir: string): SukuManifest {
  const path = join(outDir, "suku-manifest.json");
  if (!existsSync(path)) {
    throw new SukuBuildError(`No manifest at ${resolve(path)}. Run a build first.`, []);
  }
  return JSON.parse(readFileSync(path, "utf8")) as SukuManifest;
}
