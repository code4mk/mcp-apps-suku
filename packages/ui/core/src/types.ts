import type {
  CallToolResult,
  Implementation,
  RequestId,
  Tool,
} from "@modelcontextprotocol/client";
import type {
  McpUiHostCapabilities,
  McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";

export type {
  CallToolResult,
  Implementation,
  McpUiHostCapabilities,
  McpUiHostContext,
  RequestId,
  Tool,
};

/**
 * Tool contracts for a project, declared by the consumer through
 * declaration merging. Both fixtures and components are typed from it.
 *
 * @example
 * ```ts
 * declare module "@code4mk-dev/mcp-suku-core" {
 *   interface SukuToolMap {
 *     get_projects: {
 *       input: { status?: "active" | "archived" };
 *       result: { projects: Project[] };
 *     };
 *   }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SukuToolMap {}

type ToolMapIsEmpty = [keyof SukuToolMap] extends [never] ? true : false;

/** A declared tool name, or any string when no tool map is declared. */
export type SukuToolName = ToolMapIsEmpty extends true
  ? string
  : Extract<keyof SukuToolMap, string>;

/** Arguments for a declared tool, falling back to an open record. */
export type SukuToolInput<N extends string> = N extends keyof SukuToolMap
  ? SukuToolMap[N] extends { input: infer I }
    ? I
    : Record<string, unknown>
  : Record<string, unknown>;

/**
 * True when a tool's result is not actually typed.
 *
 * The tool map is an augmented interface, so an entry with a misspelled
 * key is not an error: it simply fails to match, and every result falls
 * back to `unknown`. That is silent, and it disables the type safety the
 * map exists to provide. `AssertToolsTyped` turns it into a compile
 * error at the point of declaration.
 */
export type ToolResultUntyped<N extends string> =
  unknown extends SukuToolOutput<N> ? true : false;

/**
 * Compile-time guard for a project's own tool map.
 *
 * Put it next to the `declare module` block:
 *
 * ```ts
 * type _Check = AssertToolsTyped<"get_projects" | "get_analytics">;
 * ```
 *
 * It resolves to `never` — an error wherever it is used — if any named
 * tool's `result` is missing or misspelled.
 */
export type AssertToolsTyped<N extends SukuToolName> =
  ToolResultUntyped<N> extends false ? true : never;

/** Structured result for a declared tool, falling back to unknown. */
export type SukuToolOutput<N extends string> = N extends keyof SukuToolMap
  ? SukuToolMap[N] extends { result: infer R }
    ? R
    : unknown
  : unknown;

export type SukuRuntimeStatus =
  | "uninitialized"
  | "initializing"
  | "connecting"
  | "ready"
  | "error"
  | "disposing"
  | "disposed";

/**
 * The tool call that caused this UI to render.
 *
 * Assembled from two sources, because the protocol splits them:
 * identity comes from `hostContext.toolInfo`, data from the
 * `toolinput` / `toolresult` notifications.
 *
 * Only the data half is guaranteed. `toolInfo` is optional in the
 * specification, so an invocation may carry a result and no identity.
 * Narrow on `toolName` before relying on it.
 */
export interface SukuInvocation {
  /**
   * Full tool definition, from `hostContext.toolInfo.tool`.
   *
   * Undefined when the host never sent `toolInfo` — it renders the view
   * and sends the result without naming the call that opened it. The
   * data is the same either way; only the identity is missing.
   */
  readonly tool: Tool | undefined;
  /** Convenience alias for `tool.name`. Undefined whenever `tool` is. */
  readonly toolName: string | undefined;
  /** JSON-RPC id of the originating `tools/call`, when the host supplies one. */
  readonly requestId: RequestId | undefined;
  /** Complete arguments, from the `toolinput` notification. */
  readonly input: Record<string, unknown> | undefined;
  /** Streaming arguments, from `toolinputpartial`. Superseded by `input`. */
  readonly partialInput: Record<string, unknown> | undefined;
  /** Tool result, from the `toolresult` notification. */
  readonly result: CallToolResult | null;
  /** Set when the host reports the call was cancelled. */
  readonly cancelled: { reason?: string } | null;
}

export interface SukuStatusChange {
  readonly status: SukuRuntimeStatus;
  readonly error?: SukuErrorLike;
}

export interface SukuErrorLike {
  readonly name: string;
  readonly message: string;
  readonly code: SukuErrorCode;
}

export type SukuErrorCode =
  | "already_initialized"
  | "disposed"
  | "not_ready"
  | "tool_call_failed"
  | "transport_failed"
  | "cancelled";

/**
 * Events a consumer may subscribe to through the runtime.
 *
 * A type alias rather than an interface: only aliases get the implicit
 * index signature that `Record<string, unknown>` constraints require.
 */
export type SukuEventMap = {
  statuschange: SukuStatusChange;
  invocationchange: SukuInvocation | null;
  hostcontextchange: McpUiHostContext;
  toolcancelled: { reason?: string };
};

export type SukuEventName = keyof SukuEventMap;

export type SukuUnsubscribe = () => void;

export interface SukuCallToolOptions {
  readonly signal?: AbortSignal;
}
