import type {
  CallToolResult,
  McpUiHostContext,
  RequestId,
  SukuInvocation,
  Tool,
} from "./types.js";

/**
 * Buffers the tool call that rendered this UI.
 *
 * The SDK's EventDispatcher is plain fan-out with no replay: a
 * notification dispatched before a listener attaches is lost. The host
 * may send `tool-input` and `tool-result` immediately after the
 * `initialized` notification, so a consumer that subscribes later —
 * a React effect, for instance — races the host and loses.
 *
 * This tracker is the buffer the SDK does not provide. Transports must
 * attach it *before* connecting, and expose `snapshot()` synchronously
 * so a late consumer still sees the data.
 *
 * See docs/decisions/0001-sdk-assessment.md.
 */
export class InvocationTracker {
  #tool: Tool | undefined;
  #requestId: RequestId | undefined;
  #input: Record<string, unknown> | undefined;
  #partialInput: Record<string, unknown> | undefined;
  #result: CallToolResult | null = null;
  #cancelled: { reason?: string } | null = null;

  #cached: SukuInvocation | null = null;
  #dirty = true;

  /**
   * Take tool identity from the host context.
   *
   * `toolInfo` is absent for `global` and `thread` entrypoints, where the
   * view was opened directly rather than by a tool call. That is a normal
   * state, not an error: the invocation stays null.
   */
  setHostContext(context: McpUiHostContext | undefined): void {
    const info = context?.toolInfo;
    if (!info) return;
    if (this.#tool === info.tool && this.#requestId === info.id) return;

    this.#tool = info.tool;
    this.#requestId = info.id;
    this.#dirty = true;
  }

  setInput(args: Record<string, unknown> | undefined): void {
    this.#input = args;
    // A complete input supersedes anything streamed earlier.
    this.#partialInput = undefined;
    this.#dirty = true;
  }

  setPartialInput(args: Record<string, unknown> | undefined): void {
    // Ignore a late partial once complete arguments have arrived.
    if (this.#input !== undefined) return;
    this.#partialInput = args;
    this.#dirty = true;
  }

  setResult(result: CallToolResult): void {
    this.#result = result;
    this.#dirty = true;
  }

  setCancelled(params: { reason?: string }): void {
    this.#cancelled = params;
    this.#dirty = true;
  }

  /**
   * The current invocation, or null when no tool call produced this view.
   *
   * Identity is required: without `toolInfo` there is no invocation to
   * report, even if arguments or a result arrived.
   */
  snapshot(): SukuInvocation | null {
    if (!this.#dirty) return this.#cached;

    const tool = this.#tool;
    this.#cached = tool
      ? {
          tool,
          toolName: tool.name,
          requestId: this.#requestId,
          input: this.#input,
          partialInput: this.#partialInput,
          result: this.#result,
          cancelled: this.#cancelled,
        }
      : null;

    this.#dirty = false;
    return this.#cached;
  }

  reset(): void {
    this.#tool = undefined;
    this.#requestId = undefined;
    this.#input = undefined;
    this.#partialInput = undefined;
    this.#result = null;
    this.#cancelled = null;
    this.#cached = null;
    this.#dirty = true;
  }
}
