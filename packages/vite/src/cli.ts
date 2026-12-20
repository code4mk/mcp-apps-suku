import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

import { analyzeFixtures, describeEntries } from "./analyze.js";
import { buildSuku, readManifest, SukuBuildError } from "./build.js";
import { resolveSukuConfig, SukuConfigError, type SukuConfig } from "./config.js";
import { startDevServer } from "./dev.js";
import { resolveMockSettings } from "./settings.js";

const CONFIG_FILES = [
  "suku.config.ts",
  "suku.config.mts",
  "suku.config.js",
  "suku.config.mjs",
];

export interface ParsedArgs {
  readonly command: string;
  readonly sub?: string | undefined;
  readonly flags: Readonly<Record<string, string | boolean>>;
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === undefined) continue;

    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }

    const [name, inline] = token.slice(2).split("=", 2);
    if (!name) continue;

    if (inline !== undefined) {
      flags[name] = inline;
      continue;
    }

    const next = argv[index + 1];
    // A flag followed by a value takes it; `--mock --scenario x` does not
    // swallow the next flag.
    if (next !== undefined && !next.startsWith("--")) {
      flags[name] = next;
      index += 1;
    } else {
      flags[name] = true;
    }
  }

  return {
    command: positional[0] ?? "help",
    sub: positional[1],
    flags,
  };
}

/** `--mock` / `--no-mock`, which sit above SUKU_MOCK. */
function mockFlag(flags: ParsedArgs["flags"]): boolean | undefined {
  if (flags["no-mock"] === true) return false;
  if (flags["mock"] === true) return true;
  if (typeof flags["mock"] === "string") return flags["mock"] !== "false";
  return undefined;
}

export async function loadConfig(root: string): Promise<SukuConfig> {
  const found = CONFIG_FILES.map((name) => resolve(root, name)).find(existsSync);
  if (!found) {
    throw new SukuConfigError(
      `No suku.config.ts in ${root}. Create one that exports a ` +
        `defineSukuConfig({ ... }) default.`,
    );
  }

  // Vite loads the config so a TypeScript file works without a separate
  // loader, and so the project's own aliases apply.
  const { loadConfigFromFile } = await import("vite");
  const loaded = await loadConfigFromFile(
    { command: "build", mode: "production" },
    found,
    root,
  );

  const config = (loaded?.config ?? {}) as { default?: SukuConfig } & SukuConfig;
  const resolved = config.default ?? config;

  if (!resolved || typeof resolved.name !== "string") {
    throw new SukuConfigError(
      `${found} must export a Suku config as its default export.`,
    );
  }
  return resolved;
}

const USAGE = `
suku — build MCP Apps

  suku dev [--mock|--no-mock] [--scenario <name>] [--port <n>] [--open]
  suku build [--validate]
  suku preview [--port <n>]
  suku entries
  suku mock check
  suku mock status

Flags:
  --mock, --no-mock     Force the transport, above SUKU_MOCK
  --scenario <name>     Start in a scenario
  --validate            Build, then validate the output
  --root <dir>          Project directory (default: the working directory)
`;

export async function run(argv: readonly string[]): Promise<number> {
  const { command, sub, flags } = parseArgs(argv);
  const root = resolve(
    typeof flags["root"] === "string" ? flags["root"] : process.cwd(),
  );

  if (command === "help" || flags["help"] === true) {
    console.log(USAGE.trim());
    return 0;
  }

  try {
    switch (command) {
      case "dev":
        return await devCommand(root, flags);
      case "build":
        return await buildCommand(root, flags);
      case "preview":
        return await previewCommand(root, flags);
      case "entries":
        return await entriesCommand(root);
      case "mock":
        return await mockCommand(root, sub, flags);
      default:
        console.error(`Unknown command "${command}".\n${USAGE}`);
        return 1;
    }
  } catch (error) {
    if (error instanceof SukuConfigError || error instanceof SukuBuildError) {
      // Expected failures: the message is the whole point, so no stack.
      console.error(`\n${error.message}\n`);
      return 1;
    }
    throw error;
  }
}

async function devCommand(root: string, flags: ParsedArgs["flags"]): Promise<number> {
  const config = await loadConfig(root);
  const mock = mockFlag(flags);
  const dev = await startDevServer({
    config,
    root,
    ...(mock === undefined ? {} : { mock }),
    ...(typeof flags["scenario"] === "string" ? { scenario: flags["scenario"] } : {}),
    ...(flags["port"] ? { port: Number(flags["port"]) } : {}),
    ...(flags["open"] === true ? { open: true } : {}),
  });

  console.log(dev.banner);
  console.log("\nWatching for changes...\n");
  return 0;
}

async function buildCommand(root: string, flags: ParsedArgs["flags"]): Promise<number> {
  const config = await loadConfig(root);
  const mock = mockFlag(flags);
  const result = await buildSuku({
    config,
    root,
    ...(mock === undefined ? {} : { mock }),
    ...(typeof flags["scenario"] === "string" ? { scenario: flags["scenario"] } : {}),
    validate: flags["validate"] === true,
  });

  const entries = Object.entries(result.manifest.entries);
  console.log(`\nBuilt ${entries.length} tool${entries.length === 1 ? "" : "s"}:\n`);
  for (const [id, entry] of entries) {
    console.log(`  ${id.padEnd(14)} ${entry.resourceUri}`);
  }
  console.log(`\nManifest: ${result.manifestPath}\n`);
  return 0;
}

export interface PreviewServer {
  readonly origin: string;
  readonly urls: Readonly<Record<string, string>>;
  close(): Promise<void>;
}

/**
 * Serve a build, exactly as it will be served in production.
 *
 * Exported so a test can close it; the command itself leaves it running.
 */
export async function startPreview(
  root: string,
  options: { port?: number } = {},
): Promise<PreviewServer> {
  const resolved = resolveSukuConfig(await loadConfig(root), { root, mode: "build" });

  // Reading the manifest first turns "nothing is built" into a clear
  // message rather than four empty pages.
  const manifest = readManifest(resolved.outDir);

  const { preview } = await import("vite");
  const server = await preview({
    configFile: false,
    // Vite serves `root` + `build.outDir`, so the root stays the project
    // and the output directory is named here. Pointing the root at the
    // output directory made it look for dist/dist and serve nothing.
    root,
    build: { outDir: resolved.outDir },
    // Each tool is its own document, so a directory request must resolve
    // to that tool's index.html rather than a single app shell.
    appType: "mpa",
    preview: {
      ...(options.port === undefined ? {} : { port: options.port }),
    },
  });

  const origin = server.resolvedUrls?.local[0]?.replace(/\/$/, "") ?? "";
  return {
    origin,
    urls: Object.fromEntries(
      Object.entries(manifest.entries).map(([id, entry]) => [
        id,
        `${origin}/${entry.dir}/`,
      ]),
    ),
    close: () => server.close(),
  };
}

async function previewCommand(root: string, flags: ParsedArgs["flags"]): Promise<number> {
  const server = await startPreview(root, {
    ...(flags["port"] ? { port: Number(flags["port"]) } : {}),
  });

  console.log(`\nSUKU  serving the build\n`);
  for (const [id, url] of Object.entries(server.urls)) {
    console.log(`  ${id.padEnd(14)} ${url}`);
  }
  console.log("");
  return 0;
}

async function entriesCommand(root: string): Promise<number> {
  const config = resolveSukuConfig(await loadConfig(root), { root, mode: "build" });
  const entries = describeEntries(config);

  console.log("");
  for (const entry of entries) {
    console.log(`  ${entry.id}`);
    console.log(`    uri      ${entry.resourceUri}`);
    console.log(`    source   ${entry.file}`);
    console.log(
      `    fixtures ${entry.fixtures.length > 0 ? entry.fixtures.join(", ") : "none"}`,
    );
    console.log("");
  }
  return 0;
}

async function mockCommand(
  root: string,
  sub: string | undefined,
  flags: ParsedArgs["flags"],
): Promise<number> {
  const raw = await loadConfig(root);
  const config = resolveSukuConfig(raw, { root, mode: "dev" });

  const mock = mockFlag(flags);

  if (sub === "status") {
    const settings = resolveMockSettings({
      ...(mock === undefined ? {} : { cli: { mock } }),
      env: process.env,
      config: config.mock,
      mode: "dev",
    });

    console.log("");
    const rows: [string, string, string][] = [
      ["transport", settings.enabled ? "mock" : "bridge", settings.sources.enabled],
      ["scenario", settings.scenario ?? "(default)", settings.sources.scenario],
      ["latency", JSON.stringify(settings.latency), settings.sources.latency],
      ["errorRate", String(settings.errorRate), settings.sources.errorRate],
      ["inspector", String(settings.inspector), settings.sources.inspector],
      ["strict", String(settings.strict), settings.sources.strict],
    ];
    for (const [name, value, source] of rows) {
      console.log(`  ${name.padEnd(10)} ${value.padEnd(14)} ${source}`);
    }
    console.log("");
    return 0;
  }

  if (sub === "check") {
    const report = await analyzeFixtures(config);
    console.log("");

    if (report.fixtureFiles.length === 0) {
      console.log("  No fixture modules found.");
      console.log("  Add src/mocks/index.ts, or set mock.fixtures in your config.\n");
      return 1;
    }

    console.log(`  Fixtures   ${report.fixtures.join(", ") || "none"}`);
    console.log(`  Scenarios  ${report.scenarios.join(", ") || "none"}`);
    console.log(`  Invoked    ${report.invoked.join(", ") || "none"}`);
    console.log(`  Called     ${report.called.join(", ") || "none"}`);
    console.log("");

    for (const name of report.unused) {
      console.log(
        `  unused    ${name} has a fixture, but nothing calls it and no UI opens with it`,
      );
    }
    for (const { tool, where } of report.uncovered) {
      console.log(`  missing   ${tool} is called in ${where}, with no fixture`);
    }

    if (report.unused.length === 0 && report.uncovered.length === 0) {
      console.log("  Every called tool has a fixture, and every fixture is used.");
    }

    console.log(
      "\n  Fixture shapes are checked by TypeScript against your SukuToolMap;\n" +
        "  run your project's typecheck to see those.\n",
    );
    // Advisory: a dynamically chosen tool name is invisible to this.
    return report.uncovered.length > 0 ? 1 : 0;
  }

  console.error(`Unknown subcommand "mock ${sub ?? ""}". Try: mock check, mock status.`);
  return 1;
}

/** Entry point for the `suku` binary. */
export async function main(): Promise<void> {
  const code = await run(process.argv.slice(2));
  if (code !== 0) process.exitCode = code;
}

/**
 * Run when invoked directly, without a top-level await.
 *
 * `await main()` here keeps this module evaluating until the command
 * finishes, and the command loads the project's config, which imports
 * this package. That re-entry deadlocks rather than erroring: the
 * process exits 13 having printed nothing.
 */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
