import type { AppEventMap } from "@modelcontextprotocol/ext-apps";

import type { AppLike } from "../src/bridge.js";
import type {
  CallToolResult,
  McpUiHostCapabilities,
  McpUiHostContext,
  Tool,
} from "../src/types.js";

type Listener = (params: never) => void;

/**
 * Stand-in for the SDK's `App`, reproducing the behaviour the bridge
 * depends on — including the parts that make it easy to get wrong:
 *
 * - Events are plain fan-out with no replay, like EventDispatcher.
 * - A host-context change merges into stored context before dispatch.
 * - Notifications can be dispatched mid-connect, to recreate the race.
 */
export class FakeApp implements AppLike {
  readonly #listeners = new Map<string, Set<Listener>>();

  hostContext: McpUiHostContext | undefined;
  hostCapabilities: McpUiHostCapabilities | undefined;

  connectCalls = 0;
  closeCalls = 0;
  toolCalls: Array<{ name: string; args: Record<string, unknown> | undefined }> = [];

  /** Runs inside connect(), after the handshake sets context. */
  onConnected?: (() => void) | undefined;
  connectError?: Error | undefined;
  toolResult: CallToolResult = { content: [] };
  toolError?: Error | undefined;

  constructor(init?: { hostContext?: McpUiHostContext }) {
    this.hostContext = init?.hostContext;
  }

  async connect(): Promise<void> {
    this.connectCalls += 1;
    if (this.connectError) throw this.connectError;
    // The real App assigns host context from the initialize result and
    // only then returns, so anything the host sent is already pending.
    this.onConnected?.();
  }

  async close(): Promise<void> {
    this.closeCalls += 1;
  }

  addEventListener<K extends keyof AppEventMap>(
    event: K,
    handler: (params: AppEventMap[K]) => void,
  ): void {
    let set = this.#listeners.get(event as string);
    if (!set) {
      set = new Set();
      this.#listeners.set(event as string, set);
    }
    set.add(handler as Listener);
  }

  removeEventListener<K extends keyof AppEventMap>(
    event: K,
    handler: (params: AppEventMap[K]) => void,
  ): void {
    this.#listeners.get(event as string)?.delete(handler as Listener);
  }

  getHostContext(): McpUiHostContext | undefined {
    return this.hostContext;
  }

  getHostCapabilities(): McpUiHostCapabilities | undefined {
    return this.hostCapabilities;
  }

  async callServerTool(
    params: { name: string; arguments?: Record<string, unknown> },
    options?: { signal?: AbortSignal },
  ): Promise<CallToolResult> {
    this.toolCalls.push({ name: params.name, args: params.arguments });
    if (this.toolError) throw this.toolError;
    if (options?.signal?.aborted) throw new Error("aborted");
    return this.toolResult;
  }

  /** Dispatch as the host would. No buffering, exactly like the SDK. */
  dispatch<K extends keyof AppEventMap>(event: K, params: AppEventMap[K]): void {
    if (event === "hostcontextchanged") {
      this.hostContext = { ...this.hostContext, ...(params as McpUiHostContext) };
    }
    for (const handler of [...(this.#listeners.get(event as string) ?? [])]) {
      (handler as (value: AppEventMap[K]) => void)(params);
    }
  }

  listenerCount(event: keyof AppEventMap): number {
    return this.#listeners.get(event as string)?.size ?? 0;
  }
}

export function tool(name: string): Tool {
  return { name, inputSchema: { type: "object" } };
}

export function hostContextWithTool(name: string, id = 1): McpUiHostContext {
  return { toolInfo: { id, tool: tool(name) } };
}
