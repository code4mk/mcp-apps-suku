import type {
  CallToolResult,
  McpUiHostCapabilities,
  McpUiHostContext,
  SukuToolInput,
  SukuToolName,
  SukuToolOutput,
} from "@code4mk-dev/mcp-suku-core";

/**
 * Simulated delay for one call.
 *
 * A tuple is a random range in milliseconds. `"never"` resolves never,
 * which is how a loading state is held open long enough to style it.
 */
export type SukuLatency = number | readonly [number, number] | "never";

/** What a mocked tool call produces. */
export interface SukuFixture<R = unknown> {
  content?: CallToolResult["content"];
  structuredContent?: R;
  isError?: boolean;
  latency?: SukuLatency;
}

export type SukuFixtureFor<N extends string> = SukuFixture<SukuToolOutput<N>>;

/** A fixture, or a function of the call's arguments. */
export type SukuFixtureSource<N extends string = string> =
  | SukuFixtureFor<N>
  | ((
      args: SukuToolInput<N>,
    ) => SukuFixtureFor<N> | Promise<SukuFixtureFor<N>>);

export type SukuToolFixtures = {
  [N in SukuToolName]?: SukuFixtureSource<N>;
};

/** Applies to every tool, merged *under* a tool-specific entry. */
export const WILDCARD = "*" as const;

/**
 * A named override set, mirroring the top-level shape.
 *
 * Tool fixtures live under `tools` rather than at the top level, so a
 * tool named `host` or `invocation` cannot collide with a reserved key.
 */
export interface SukuScenario {
  readonly tools?: SukuToolFixtures & { readonly [WILDCARD]?: SukuFixture };
  /** Replace the invocation, including with null to test the empty path. */
  readonly invocation?: SukuInvocationFixture | null;
  readonly host?: SukuHostFixture;
}

export interface SukuInvocationFixture {
  readonly toolName: string;
  readonly input?: Record<string, unknown>;
  /** Defaults to the fixture registered for `toolName`. */
  readonly result?: SukuFixture;
  readonly requestId?: string | number;
}

export interface SukuHostFixture {
  readonly theme?: "light" | "dark";
  readonly displayMode?: McpUiHostContext["displayMode"];
  readonly locale?: string;
  readonly capabilities?: McpUiHostCapabilities;
  readonly styles?: McpUiHostContext["styles"];
  readonly safeAreaInsets?: McpUiHostContext["safeAreaInsets"];
  /** Anything else the host might report. */
  readonly extra?: Record<string, unknown>;
}

export interface SukuMocks {
  readonly invocation?: SukuInvocationFixture | null;
  readonly host?: SukuHostFixture;
  readonly tools?: SukuToolFixtures;
  readonly scenarios?: Record<string, SukuScenario>;
}

export interface RecordedCall {
  readonly name: string;
  readonly args: Record<string, unknown>;
  readonly at: number;
  /** Wall-clock time the call took, simulated latency included. */
  readonly durationMs: number;
  readonly result?: CallToolResult;
  readonly error?: string;
}
