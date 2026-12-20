import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

import type { InlineConfig } from "vite";

import type { MockConfig } from "./settings.js";

export type SukuFormat = "independent" | "singlefile";

export interface SukuBuildConfig {
  /** One directory per tool (default), or one self-contained document each. */
  format?: SukuFormat;
  /** Strategy A: absolute base URL assets are served from. */
  assetBaseUrl?: string;
  /** Subresource Integrity for remote assets. Defaults to true under Strategy A. */
  integrity?: boolean;
  sourcemap?: boolean;
  outDir?: string;
}

export interface SukuMockBuildConfig extends MockConfig {
  /** A module path, or one per entry. Discovered when unset. */
  fixtures?: string | Record<string, string>;
}

/**
 * A Vite config whose plugins are not nominally type-checked.
 *
 * `PluginOption` is a deeply recursive type, so TypeScript compares two
 * copies of Vite nominally. A consumer whose `@vitejs/plugin-react`
 * resolves a different peer-hash variant of the same Vite version than
 * this package did gets twenty lines about `HotUpdatePluginContext`
 * being "two different types with this name" — for a config that is
 * entirely correct and works at runtime. pnpm produces exactly that
 * split routinely, and nothing a consumer can do in their own project
 * fixes it.
 *
 * Everything else in the config is still checked. Plugins are passed
 * straight to Vite, which validates them itself.
 */
export type SukuViteConfig = Omit<InlineConfig, "plugins"> & {
  plugins?: unknown[];
};

export interface SukuConfig {
  /** Reported to the host. Defaults to the project's package.json version. */
  version?: string;
  /** Application name. Used in resource URIs. */
  name: string;
  /** Entry id to source file. Discovered from `entriesDir` when unset. */
  entries?: Record<string, string>;
  /** Where discovery looks. Default "src/tools". */
  entriesDir?: string;
  /** Default `ui://{name}`. */
  resourceUriPrefix?: string;
  build?: SukuBuildConfig;
  mock?: SukuMockBuildConfig;
  /** Merged into every per-entry Vite build. Put framework plugins here. */
  vite?: SukuViteConfig;
}

export interface ResolvedEntry {
  readonly id: string;
  /** Absolute path to the source entry module. */
  readonly file: string;
  readonly resourceUri: string;
  /** Output directory, relative to outDir. */
  readonly dir: string;
}

export interface ResolvedSukuConfig {
  readonly name: string;
  readonly root: string;
  readonly outDir: string;
  readonly entries: readonly ResolvedEntry[];
  readonly format: SukuFormat;
  readonly version: string;
  readonly assetBaseUrl: string | null;
  readonly integrity: boolean;
  readonly sourcemap: boolean;
  readonly resourceUriPrefix: string;
  readonly mock: SukuMockBuildConfig;
  readonly vite: SukuViteConfig;
}

export class SukuConfigError extends Error {
  override readonly name = "SukuConfigError";
}

/** Identity at runtime; its value is the type checking and the editor help. */
export function defineSukuConfig(config: SukuConfig): SukuConfig {
  return config;
}

/**
 * Entry ids become directory names, URI segments and dev routes, so they
 * are restricted rather than sanitised: silently rewriting an id would
 * make the manifest disagree with the directory on disk.
 */
const ENTRY_ID = /^[a-z0-9][a-z0-9._-]*$/i;
const ENTRY_FILES = ["index.tsx", "index.ts", "index.jsx", "index.js"];

export function discoverEntries(root: string, entriesDir: string): Record<string, string> {
  const base = resolve(root, entriesDir);
  if (!existsSync(base)) return {};

  const found: Record<string, string> = {};
  // Sorted, so a discovered build is as deterministic as a configured one.
  for (const name of readdirSync(base).sort()) {
    const dir = join(base, name);
    if (!statSync(dir).isDirectory()) continue;
    const file = ENTRY_FILES.map((f) => join(dir, f)).find((f) => existsSync(f));
    if (file) found[name] = file;
  }
  return found;
}

function fail(message: string): never {
  throw new SukuConfigError(message);
}

/**
 * The version reported to the host at the handshake.
 *
 * Read from the project's package.json so it tracks releases without a
 * second place to remember to bump.
 */
function projectVersion(root: string): string {
  try {
    const raw = readFileSync(resolve(root, "package.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    const version = (parsed as { version?: unknown }).version;
    return typeof version === "string" ? version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export function resolveSukuConfig(
  config: SukuConfig,
  options: { root?: string | undefined; mode?: "dev" | "build" | undefined } = {},
): ResolvedSukuConfig {
  const root = resolve(options.root ?? process.cwd());

  if (typeof config.name !== "string" || config.name.trim() === "") {
    fail("`name` is required and must be a non-empty string.");
  }
  if (!ENTRY_ID.test(config.name)) {
    fail(
      `Invalid app name "${config.name}". Use letters, digits, dot, dash or ` +
        `underscore, starting with a letter or digit: it appears in resource URIs.`,
    );
  }

  const build = config.build ?? {};
  const format: SukuFormat = build.format ?? "independent";
  if (format !== "independent" && format !== "singlefile") {
    fail(`Invalid build.format "${String(format)}". Use "independent" or "singlefile".`);
  }

  const entriesDir = config.entriesDir ?? "src/tools";
  const declared = config.entries ?? discoverEntries(root, entriesDir);

  if (Object.keys(declared).length === 0) {
    fail(
      `No entries found. Add source files under "${entriesDir}/<name>/index.tsx", ` +
        `or set \`entries\` explicitly in your Suku config.`,
    );
  }

  const prefix = (config.resourceUriPrefix ?? `ui://${config.name}`).replace(/\/+$/, "");
  const seenUri = new Map<string, string>();
  const entries: ResolvedEntry[] = [];

  for (const id of Object.keys(declared).sort()) {
    if (!ENTRY_ID.test(id)) {
      fail(
        `Invalid entry id "${id}". Use letters, digits, dot, dash or underscore, ` +
          `starting with a letter or digit: an entry id becomes a directory name, ` +
          `a URI segment and a dev route.`,
      );
    }

    const declaredPath = declared[id];
    if (typeof declaredPath !== "string" || declaredPath.trim() === "") {
      fail(`Entry "${id}" must map to a source file path.`);
    }

    const file = isAbsolute(declaredPath) ? declaredPath : resolve(root, declaredPath);
    if (!existsSync(file)) {
      fail(`Entry "${id}" points at "${declaredPath}", which does not exist.`);
    }
    if (!statSync(file).isFile()) {
      fail(`Entry "${id}" points at "${declaredPath}", which is not a file.`);
    }

    const resourceUri = `${prefix}/${id}`;
    const clash = seenUri.get(resourceUri);
    if (clash) {
      fail(`Entries "${clash}" and "${id}" both resolve to ${resourceUri}.`);
    }
    seenUri.set(resourceUri, id);

    entries.push({ id, file, resourceUri, dir: `apps/${id}` });
  }

  let assetBaseUrl: string | null = null;
  if (build.assetBaseUrl !== undefined && build.assetBaseUrl !== null) {
    if (typeof build.assetBaseUrl !== "string") {
      fail("`build.assetBaseUrl` must be an absolute URL string.");
    }
    let parsed: URL;
    try {
      parsed = new URL(build.assetBaseUrl);
    } catch {
      return fail(
        `Invalid build.assetBaseUrl "${build.assetBaseUrl}". It must be an absolute ` +
          `URL, because a relative path has nothing to resolve against inside an ` +
          `inlined document.`,
      );
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      fail(`build.assetBaseUrl must be http or https, not "${parsed.protocol}".`);
    }
    assetBaseUrl = build.assetBaseUrl.endsWith("/")
      ? build.assetBaseUrl
      : `${build.assetBaseUrl}/`;
  }

  if (assetBaseUrl && format === "singlefile") {
    fail(
      "`build.assetBaseUrl` and `format: \"singlefile\"` conflict: a single-file " +
        "document has its assets inlined, so there is nothing to serve from a base URL.",
    );
  }

  return {
    name: config.name,
    version: config.version ?? projectVersion(root),
    root,
    outDir: resolve(root, build.outDir ?? "dist"),
    entries,
    format,
    assetBaseUrl,
    // Remote executable code without SRI turns a CDN compromise into code
    // execution inside the host, so Strategy A opts in by default.
    integrity: build.integrity ?? assetBaseUrl !== null,
    sourcemap: build.sourcemap ?? false,
    resourceUriPrefix: prefix,
    mock: config.mock ?? {},
    vite: config.vite ?? {},
  };
}
