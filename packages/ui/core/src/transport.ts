import type {
  CallToolResult,
  McpUiHostCapabilities,
  McpUiHostContext,
  SukuCallToolOptions,
  SukuEventMap,
  SukuInvocation,
  SukuUnsubscribe,
} from "./types.js";

/**
 * The single seam at which a real host is swapped for a mock.
 *
 * The runtime resolves a transport once, at construction, and never
 * branches on which kind it has. That is what lets component code move
 * between mock and production unchanged.
 */
export interface SukuTransport {
  readonly kind: "bridge" | "custom";

  /**
   * Establish host communication.
   *
   * An implementation must register its tool-notification listeners
   * *before* opening the connection. See InvocationTracker.
   */
  connect(): Promise<void>;

  /** The buffered tool call that rendered this UI, or null. */
  getInvocation(): SukuInvocation | null;

  callTool(
    name: string,
    args: Record<string, unknown>,
    options?: SukuCallToolOptions,
  ): Promise<CallToolResult>;

  getHostContext(): McpUiHostContext | undefined;

  getCapabilities(): McpUiHostCapabilities | undefined;

  on<K extends keyof SukuEventMap>(
    event: K,
    handler: (payload: SukuEventMap[K]) => void,
  ): SukuUnsubscribe;

  close(): Promise<void>;
}
