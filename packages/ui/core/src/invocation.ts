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
 * The two halves are independent. Data arrives as notifications, identity
 * in `hostContext.toolInfo`, and the specification marks that optional —
 * so an invocation may have a result and no name. It is never the other
 * way round that matters: holding a result back for want of a name is how
 * a view ends up showing its empty state while the host is sending it
 * everything it asked for.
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

  /**
   * Whether the host has said anything about a call at all.
   *
   * Tracked rather than derived from the fields: `setInput(undefined)` is
   * a host reporting a call that took no arguments, and a tool result may
   * legitimately be `{ content: [] }`. Neither is distinguishable from
   * "never called" by looking at the values alone.
   */
  #seen = false;

  #cached: SukuInvocation | null = null;
  #dirty = true;

  /**
   * Take tool identity from the host context.
   *
   * `toolInfo` is optional in the specification. It is absent for `global`
   * and `thread` entrypoints, where no tool call opened the view — and it
   * is also absent on hosts that simply do not send it. Those two look
   * identical here, so this method never decides on its own whether a call
   * happened; the notifications do.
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
    this.#seen = true;
    this.#dirty = true;
  }

  setPartialInput(args: Record<string, unknown> | undefined): void {
    // Ignore a late partial once complete arguments have arrived.
    if (this.#input !== undefined) return;
    this.#partialInput = args;
    this.#seen = true;
    this.#dirty = true;
  }

  setResult(result: CallToolResult): void {
    this.#result = result;
    this.#seen = true;
    this.#dirty = true;
  }

  setCancelled(params: { reason?: string }): void {
    this.#cancelled = params;
    this.#seen = true;
    this.#dirty = true;
  }

  /**
   * The current invocation, or null when no tool call produced this view.
   *
   * What makes an invocation is evidence that a call happened, not proof
   * of which call it was. A host that sends `tool-input` or `tool-result`
   * has told us a tool ran; whether it also sent `toolInfo` decides only
   * whether `tool` and `toolName` are populated.
   *
   * Requiring identity instead would discard a result the host had
   * already delivered, and every view would show its empty state. A
   * `global` or `thread` entrypoint is still null, because a view opened
   * without a call receives none of these notifications.
   */
  snapshot(): SukuInvocation | null {
    if (!this.#dirty) return this.#cached;

    const tool = this.#tool;
    this.#cached =
      tool !== undefined || this.#seen
        ? {
            tool,
            toolName: tool?.name,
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
    this.#seen = false;
    this.#cached = null;
    this.#dirty = true;
  }
}
