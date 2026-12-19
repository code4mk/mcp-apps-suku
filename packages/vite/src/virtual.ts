import { existsSync } from "node:fs";
import { resolve } from "node:path";

import type { ResolvedSukuConfig } from "./config.js";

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
  if (typeof configured === "string") return [resolve(config.root, configured)];
  if (configured && typeof configured === "object") {
    const scoped = configured[entryId];
    return scoped ? [resolve(config.root, scoped)] : [];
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
}

function literal(value: unknown): string {
  return JSON.stringify(value ?? null);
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
      `import { createBridgeRuntime } from "@code4mk/mcp-suku-core";`,
      ``,
      `export const isMock = false;`,
      `export const scenario = null;`,
      `export function createRuntime(options) {`,
      `  return createBridgeRuntime(options);`,
      `}`,
      ``,
    ].join("\n");
  }

  const imports = options.fixtures.map(
    (path, index) => `import fixtures${index} from ${JSON.stringify(path)};`,
  );
  const merge =
    options.fixtures.length === 0
      ? "{}"
      : options.fixtures.length === 1
        ? "fixtures0"
        : `{
  ...${options.fixtures.map((_, i) => `fixtures${i}`).join(",\n  ...")},
  tools: { ${options.fixtures.map((_, i) => `...fixtures${i}.tools`).join(", ")} },
  scenarios: { ${options.fixtures.map((_, i) => `...fixtures${i}.scenarios`).join(", ")} },
}`;

  return [
    `import { createMockRuntime } from "@code4mk/mcp-suku-mock";`,
    ...imports,
    ``,
    `const mocks = ${merge};`,
    ``,
    `export const isMock = true;`,
    `export const scenario = ${literal(options.scenario)};`,
    `export function createRuntime() {`,
    `  const params = new URLSearchParams(globalThis.location?.search ?? "");`,
    `  return createMockRuntime({`,
    `    mocks,`,
    `    // The query parameter wins, so a preview link can carry a state.`,
    `    scenario: params.get("scenario") ?? ${literal(options.scenario)} ?? undefined,`,
    `    latency: ${literal(options.latency)} ?? undefined,`,
    `    errorRate: ${literal(options.errorRate)} ?? undefined,`,
    `    strict: ${literal(options.strict)} ?? undefined,`,
    `  });`,
    `}`,
    ``,
  ].join("\n");
}
