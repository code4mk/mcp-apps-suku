import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { SukuConfigError, type ResolvedSukuConfig } from "./config.js";

export const RUNTIME_ID = "virtual:suku/runtime";
export const RESOLVED_RUNTIME_ID = "\0virtual:suku/runtime";

/**
 * Fixture discovery, per spec 13.9. Entry-scoped fixtures merge over
 * shared ones, so a project can keep one default set and override a
 * single tool.
 */
export function discoverFixtures(
  config: ResolvedSukuConfig,
  entryId: string,
): string[] {
  const configured = config.mock.fixtures;

  // A configured path that does not exist is a mistake worth naming.
  // Left to resolve later it surfaces as a bundler error about a module
  // the developer never wrote an import for.
  const required = (path: string, where: string): string[] => {
    const full = resolve(config.root, path);
    if (!existsSync(full)) {
      throw new SukuConfigError(
        `${where} points at "${path}", which does not exist. Fix the path, ` +
          `or remove it to let Suku discover fixtures (see 13.9).`,
      );
    }
    return [full];
  };

  if (typeof configured === "string") return required(configured, "`mock.fixtures`");
  if (configured && typeof configured === "object") {
    const scoped = configured[entryId];
    return scoped ? required(scoped, `\`mock.fixtures.${entryId}\``) : [];
  }

  const shared = ["src/mocks/index.ts", "src/mocks/index.tsx"]
    .map((p) => resolve(config.root, p))
    .find(existsSync);
  const scoped = [
    `src/tools/${entryId}/mocks.ts`,
    `src/tools/${entryId}/mocks.tsx`,
    `src/mocks/${entryId}.ts`,
    `src/mocks/${entryId}.tsx`,
  ]
    .map((p) => resolve(config.root, p))
    .find(existsSync);

  // Shared first, scoped second: the later spread wins per tool name.
  return [shared, scoped].filter((p): p is string => p !== undefined);
}

export interface RuntimeModuleOptions {
  readonly mock: boolean;
  readonly fixtures: readonly string[];
  readonly scenario?: string | undefined;
  readonly latency?: number | readonly [number, number] | "never" | undefined;
  readonly errorRate?: number | undefined;
  readonly strict?: boolean | undefined;
  /** Mount the dev inspector. Never true in a build. */
  readonly inspector?: boolean | undefined;
  /**
   * Dev only: fixtures per entry, selected by the preview route.
   *
   * The dev server runs one module graph for every entry, so the module
   * carries them all and picks at runtime. A build has one graph per
   * entry and uses `fixtures` instead.
   */
  readonly entryFixtures?: Readonly<Record<string, readonly string[]>> | undefined;
  readonly devPrefix?: string | undefined;
  /**
   * How the app identifies itself to the host.
   *
   * Generated into the module so `createRuntime()` takes the same
   * arguments on both branches: none. Requiring it from the caller made
   * the call that works against mocks throw against a real host, which
   * is the one failure the seam exists to prevent.
   */
  readonly appInfo?: { readonly name: string; readonly version: string } | undefined;
}

function literal(value: unknown): string {
  return JSON.stringify(value ?? null);
}

/** Merge fixture modules: later ones win per tool and per scenario. */
function mergeExpression(names: readonly string[]): string {
  if (names.length === 0) return "{}";
  if (names.length === 1) return names[0]!;
  return `{
  ...${names.join(",\n  ...")},
  tools: { ${names.map((n) => `...${n}.tools`).join(", ")} },
  scenarios: { ${names.map((n) => `...${n}.scenarios`).join(", ")} },
}`;
}

/**
 * The dev variant: every entry's fixtures, selected by preview route.
 *
 * Opening `/__suku/tickets` should show the tickets UI as the host would
 * open it, which means that entry's own fixtures and its own invocation.
 */
function devRuntimeModule(options: RuntimeModuleOptions): string {
  const byEntry = options.entryFixtures ?? {};
  const paths = [...new Set(Object.values(byEntry).flat())];
  const alias = new Map(paths.map((path, index) => [path, `fixtures${index}`]));

  const entries = Object.entries(byEntry).map(([id, files]) => {
    const names = files.map((file) => alias.get(file)!);
    return `  ${JSON.stringify(id)}: ${mergeExpression(names)},`;
  });

  const prefix = options.devPrefix ?? "/__suku/";

  return [
    `import { createMockRuntime } from "@code4mk-dev/mcp-suku-mock";`,
    ...(options.inspector
      ? [`import { mountInspector } from "@code4mk-dev/mcp-suku-mock/inspector";`]
      : []),
    ...paths.map((path) => `import ${alias.get(path)!} from ${JSON.stringify(path)};`),
    ``,
    `const byEntry = {`,
    ...entries,
    `};`,
    ``,
    `function currentEntry() {`,
    `  const path = globalThis.location?.pathname ?? "";`,
    `  const prefix = ${JSON.stringify(prefix)};`,
    `  if (!path.startsWith(prefix)) return "";`,
    `  const id = path.slice(prefix.length);`,
    // No regular expression here: an escape inside a template literal
    // is read twice, and the first version emitted `//$/`.
    `  return id.endsWith("/") ? id.slice(0, -1) : id;`,
    `}`,
    ``,
    `export const isMock = true;`,
    `export const scenario = ${literal(options.scenario)};`,
    `export function createRuntime(options) {`,
    `  const params = new URLSearchParams(globalThis.location?.search ?? "");`,
    `  const mocks = byEntry[currentEntry()] ?? {};`,
    `  const runtime = createMockRuntime({`,
    `    mocks,`,
    `    // The query parameter wins, so a preview link can carry a state.`,
    `    scenario: params.get("scenario") ?? ${literal(options.scenario)} ?? undefined,`,
    `    latency: ${literal(options.latency)} ?? undefined,`,
    `    errorRate: ${literal(options.errorRate)} ?? undefined,`,
    `    strict: ${literal(options.strict)} ?? undefined,`,
    `  });`,
    ...(options.inspector
      ? [
          `  if (typeof document !== "undefined") {`,
          `    queueMicrotask(() => mountInspector(runtime));`,
          `  }`,
        ]
      : []),
    `  return runtime;`,
    `}`,
    ``,
  ].join("\n");
}

/**
 * The module an application imports instead of choosing a transport.
 *
 * This is the seam that makes `SUKU_MOCK` a build-time decision: the
 * production branch never mentions the mock package, so it cannot reach
 * the bundle even as dead code, and flipping the variable needs no
 * application change.
 */
export function runtimeModule(options: RuntimeModuleOptions): string {
  if (!options.mock) {
    return [
      `import { createBridgeRuntime } from "@code4mk-dev/mcp-suku-core";`,
      ``,
      `export const isMock = false;`,
      `export const scenario = null;`,
      `export function createRuntime(options) {`,
      `  return createBridgeRuntime({`,
      `    appInfo: ${literal(options.appInfo ?? { name: "suku-app", version: "0.0.0" })},`,
      `    ...options,`,
      `  });`,
      `}`,
      ``,
    ].join("\n");
  }

  if (options.entryFixtures) return devRuntimeModule(options);

  const imports = options.fixtures.map(
    (path, index) => `import fixtures${index} from ${JSON.stringify(path)};`,
  );
  const merge = mergeExpression(options.fixtures.map((_, index) => `fixtures${index}`));

  // The inspector is referenced only here, on the mock branch, so it
  // cannot reach a production bundle even as an unused import.
  const inspector = options.inspector
    ? [`import { mountInspector } from "@code4mk-dev/mcp-suku-mock/inspector";`]
    : [];

  return [
    `import { createMockRuntime } from "@code4mk-dev/mcp-suku-mock";`,
    ...inspector,
    ...imports,
    ``,
    `const mocks = ${merge};`,
    ``,
    `export const isMock = true;`,
    `export const scenario = ${literal(options.scenario)};`,
    `export function createRuntime(options) {`,
    `  const params = new URLSearchParams(globalThis.location?.search ?? "");`,
    `  const runtime = createMockRuntime({`,
    `    mocks,`,
    `    // The query parameter wins, so a preview link can carry a state.`,
    `    scenario: params.get("scenario") ?? ${literal(options.scenario)} ?? undefined,`,
    `    latency: ${literal(options.latency)} ?? undefined,`,
    `    errorRate: ${literal(options.errorRate)} ?? undefined,`,
    `    strict: ${literal(options.strict)} ?? undefined,`,
    `  });`,
    ...(options.inspector
      ? [
          `  // Mounted after the runtime exists, outside the app root.`,
          `  if (typeof document !== "undefined") {`,
          `    queueMicrotask(() => mountInspector(runtime));`,
          `  }`,
        ]
      : []),
    `  return runtime;`,
    `}`,
    ``,
  ].join("\n");
}
