import {
  BridgeTransport,
  createSukuRuntime,
  type CallToolResult,
  type McpUiHostCapabilities,
  type McpUiHostContext,
  type SukuRuntime,
  type Tool,
} from "@code4mk-dev/mcp-suku-core";
import type { AppEventMap } from "@modelcontextprotocol/ext-apps";

type Listener = (params: never) => void;

/** Mirrors the SDK's App closely enough to exercise the bridge. */
export class FakeApp {
  readonly #listeners = new Map<string, Set<Listener>>();

  hostContext: McpUiHostContext | undefined;
  hostCapabilities: McpUiHostCapabilities | undefined;

  connectCalls = 0;
  closeCalls = 0;
  toolCalls: Array<{ name: string; args: Record<string, unknown> | undefined }> = [];

  onConnected?: (() => void) | undefined;
  connectError?: Error | undefined;
  toolError?: Error | undefined;
  toolResult: CallToolResult = { content: [] };
  /** Resolve a tool call manually, to test overlapping requests. */
  deferTool?: ((resolve: (r: CallToolResult) => void) => void) | undefined;

  constructor(init?: { hostContext?: McpUiHostContext }) {
    this.hostContext = init?.hostContext;
  }

  async connect(): Promise<void> {
    this.connectCalls += 1;
    if (this.connectError) throw this.connectError;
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

  async callServerTool(params: {
    name: string;
    arguments?: Record<string, unknown>;
  }): Promise<CallToolResult> {
    this.toolCalls.push({ name: params.name, args: params.arguments });
    if (this.toolError) throw this.toolError;
    if (this.deferTool) {
      const defer = this.deferTool;
      return new Promise<CallToolResult>((resolve) => defer(resolve));
    }
    return this.toolResult;
  }

  dispatch<K extends keyof AppEventMap>(event: K, params: AppEventMap[K]): void {
    if (event === "hostcontextchanged") {
      this.hostContext = { ...this.hostContext, ...(params as McpUiHostContext) };
    }
    for (const handler of [...(this.#listeners.get(event as string) ?? [])]) {
      (handler as (value: AppEventMap[K]) => void)(params);
    }
  }
}

export function tool(name: string): Tool {
  return { name, inputSchema: { type: "object" } };
}

export function hostContextWithTool(name: string, id = 1): McpUiHostContext {
  return { toolInfo: { id, tool: tool(name) } };
}

export function runtimeFor(app: FakeApp): SukuRuntime {
  return createSukuRuntime({ transport: new BridgeTransport({ app }) });
}
