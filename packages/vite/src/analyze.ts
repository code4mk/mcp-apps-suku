import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

import { createServer } from "vite";

import type { ResolvedSukuConfig } from "./config.js";
import { discoverFixtures } from "./virtual.js";

export interface FixtureReport {
  /** Declared for a tool nothing calls and nothing opens a UI with. */
  readonly unused: readonly string[];
  /** Called in source with no fixture: strict mode will reject these. */
  readonly uncovered: readonly { tool: string; where: string }[];
  /** Tool names found at call sites in source. */
  readonly called: readonly string[];
  /** Tool names a fixture declares, base and scenario overrides. */
  readonly fixtures: readonly string[];
  /** Tools a UI is opened with, so their fixture is used on mount. */
  readonly invoked: readonly string[];
  readonly scenarios: readonly string[];
  readonly fixtureFiles: readonly string[];
}

const SOURCE = new Set([".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs"]);

function sources(dir: string, found: string[] = []): string[] {
  if (!existsSync(dir)) return found;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, found);
    else if (SOURCE.has(extname(path))) found.push(path);
  }
  return found;
}

/**
 * Tool names the source calls.
 *
 * Text matching, not type analysis: it finds the literal call sites a
 * developer writes, which is what the report is about. A dynamically
 * computed name is invisible to it, so the report is advisory.
 */
const CALL_SITES = [
  /useMcpTool\(\s*["'`]([a-zA-Z0-9_.-]+)["'`]/g,
  /\bcallTool\(\s*["'`]([a-zA-Z0-9_.-]+)["'`]/g,
];

interface LoadedMocks {
  tools?: Record<string, unknown>;
  scenarios?: Record<string, { tools?: Record<string, unknown>; invocation?: unknown }>;
  invocation?: { toolName?: string } | null;
}

/**
 * Load the fixture modules and read them.
 *
 * Parsing the source with regular expressions was the first attempt and
 * it reported nonsense: nested keys inside `structuredContent` looked
 * like tool names. Executing the module gives the real object, which is
 * what the fixtures mean at runtime anyway.
 */
async function loadFixtures(
  config: ResolvedSukuConfig,
  files: readonly string[],
): Promise<LoadedMocks[]> {
  if (files.length === 0) return [];

  const server = await createServer({
    configFile: false,
    root: config.root,
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });

  try {
    const loaded: LoadedMocks[] = [];
    for (const file of files) {
      const module = (await server.ssrLoadModule(file)) as { default?: LoadedMocks };
      if (module.default) loaded.push(module.default);
    }
    return loaded;
  } finally {
    await server.close();
  }
}

export async function analyzeFixtures(
  config: ResolvedSukuConfig,
): Promise<FixtureReport> {
  const fixtureFiles = new Set<string>();
  for (const entry of config.entries) {
    for (const path of discoverFixtures(config, entry.id)) fixtureFiles.add(path);
  }

  const modules = await loadFixtures(config, [...fixtureFiles]);

  const fixtures = new Set<string>();
  const scenarios = new Set<string>();
  const invoked = new Set<string>();

  for (const mocks of modules) {
    for (const name of Object.keys(mocks.tools ?? {})) fixtures.add(name);
    if (mocks.invocation?.toolName) invoked.add(mocks.invocation.toolName);

    for (const [name, scenario] of Object.entries(mocks.scenarios ?? {})) {
      scenarios.add(name);
      for (const tool of Object.keys(scenario.tools ?? {})) {
        if (tool !== "*") fixtures.add(tool);
      }
      const toolName = (scenario.invocation as { toolName?: string } | null)?.toolName;
      if (toolName) invoked.add(toolName);
    }
  }

  const called = new Map<string, string>();
  for (const file of sources(join(config.root, "src"))) {
    if (fixtureFiles.has(file)) continue;
    const contents = readFileSync(file, "utf8");
    for (const pattern of CALL_SITES) {
      for (const match of contents.matchAll(pattern)) {
        const name = match[1];
        if (name && !called.has(name)) called.set(name, relative(config.root, file));
      }
    }
  }

  return {
    called: [...called.keys()].sort(),
    fixtures: [...fixtures].sort(),
    invoked: [...invoked].sort(),
    scenarios: [...scenarios].sort(),
    fixtureFiles: [...fixtureFiles].sort(),
    // A fixture reached through the invocation is used on mount, even
    // though no call site names it.
    unused: [...fixtures]
      .filter((name) => !called.has(name) && !invoked.has(name))
      .sort(),
    uncovered: [...called.entries()]
      .filter(([name]) => !fixtures.has(name))
      .map(([tool, where]) => ({ tool, where }))
      .sort((a, b) => a.tool.localeCompare(b.tool)),
  };
}

export interface EntryReport {
  readonly id: string;
  readonly resourceUri: string;
  readonly file: string;
  readonly fixtures: readonly string[];
}

export function describeEntries(config: ResolvedSukuConfig): EntryReport[] {
  return config.entries.map((entry) => ({
    id: entry.id,
    resourceUri: entry.resourceUri,
    file: relative(config.root, entry.file),
    fixtures: discoverFixtures(config, entry.id).map((path) =>
      relative(config.root, path),
    ),
  }));
}
