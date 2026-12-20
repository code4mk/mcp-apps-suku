import type { CallToolResult, McpUiHostContext } from "@code4mk-dev/mcp-suku-core";

import {
  WILDCARD,
  type SukuFixture,
  type SukuHostFixture,
  type SukuLatency,
  type SukuMocks,
  type SukuScenario,
} from "./types.js";

type AnyFixtureSource =
  | SukuFixture
  | ((args: Record<string, unknown>) => SukuFixture | Promise<SukuFixture>);

function sourceFor(
  bag: Record<string, unknown> | undefined,
  name: string,
): AnyFixtureSource | undefined {
  const found = bag?.[name];
  return found as AnyFixtureSource | undefined;
}

/**
 * Find the fixture for a tool in the active scenario.
 *
 * A scenario's own entry wins over the default set. The `"*"` entry is
 * merged *underneath* whichever is chosen, so a broad `{ latency: 3000 }`
 * applies everywhere without erasing a tool's own data.
 */
export async function resolveFixture(
  mocks: SukuMocks,
  scenarioName: string | undefined,
  toolName: string,
  args: Record<string, unknown>,
): Promise<SukuFixture | undefined> {
  const scenario: SukuScenario | undefined = scenarioName
    ? mocks.scenarios?.[scenarioName]
    : undefined;

  const specific =
    sourceFor(scenario?.tools as Record<string, unknown> | undefined, toolName) ??
    sourceFor(mocks.tools as Record<string, unknown> | undefined, toolName);

  const wildcard = scenario?.tools?.[WILDCARD];

  if (specific === undefined && wildcard === undefined) return undefined;

  const resolved = specific === undefined ? {} : await materialize(specific, args);
  return wildcard ? { ...wildcard, ...resolved } : resolved;
}

async function materialize(
  source: AnyFixtureSource,
  args: Record<string, unknown>,
): Promise<SukuFixture> {
  return typeof source === "function" ? await source(args) : source;
}

export function fixtureToResult(fixture: SukuFixture): CallToolResult {
  const result: CallToolResult = { content: fixture.content ?? [] };
  if (fixture.structuredContent !== undefined) {
    result.structuredContent = fixture.structuredContent as Record<string, unknown>;
  }
  if (fixture.isError) result.isError = true;
  return result;
}

/** Resolve a delay. A tuple is a random range; `"never"` means never. */
export function delayFor(
  latency: SukuLatency | undefined,
  random: () => number,
): number | "never" {
  if (latency === undefined) return 0;
  if (latency === "never") return "never";
  if (typeof latency === "number") return Math.max(0, latency);
  const [min, max] = latency;
  return Math.round(min + random() * (max - min));
}

export function sleep(ms: number | "never", signal?: AbortSignal): Promise<void> {
  if (ms === "never") {
    // Held open deliberately, so a loading state can be inspected and
    // styled. Still abortable, so a test or an unmount can escape it.
    return new Promise<void>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new Error("aborted")), {
        once: true,
      });
    });
  }
  if (ms <= 0) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}

/**
 * Build a host context from fixtures.
 *
 * Capabilities default to **none**. Hosts differ, and an app that
 * assumes a capability exists breaks on the first host that lacks it.
 * Making absence the default surfaces those paths during development
 * rather than in front of a user.
 */
export function buildHostContext(
  base: SukuHostFixture | undefined,
  scenario: SukuHostFixture | undefined,
): McpUiHostContext {
  const host: SukuHostFixture = { ...base, ...scenario };
  const context: McpUiHostContext = { ...host.extra };

  if (host.theme !== undefined) context.theme = host.theme;
  if (host.displayMode !== undefined) context.displayMode = host.displayMode;
  if (host.locale !== undefined) context.locale = host.locale;
  if (host.styles !== undefined) context.styles = host.styles;
  if (host.safeAreaInsets !== undefined) context.safeAreaInsets = host.safeAreaInsets;

  return context;
}
