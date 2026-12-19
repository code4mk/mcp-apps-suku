import { Emitter } from "./emitter.js";
import { SukuError } from "./errors.js";
import type { SukuTransport } from "./transport.js";
import type {
  CallToolResult,
  McpUiHostCapabilities,
  McpUiHostContext,
  SukuCallToolOptions,
  SukuEventMap,
  SukuInvocation,
  SukuRuntimeStatus,
  SukuToolInput,
  SukuToolName,
  SukuUnsubscribe,
} from "./types.js";

export interface SukuRuntime {
  readonly status: SukuRuntimeStatus;

  initialize(): Promise<void>;

  /** The tool call that rendered this UI, or null. Synchronous by design. */
  getInvocation(): SukuInvocation | null;

  getHostContext(): McpUiHostContext | undefined;

  getCapabilities(): McpUiHostCapabilities | undefined;

  callTool<N extends SukuToolName>(
    name: N,
    args: SukuToolInput<N>,
    options?: SukuCallToolOptions,
  ): Promise<CallToolResult>;

  subscribe<K extends keyof SukuEventMap>(
    event: K,
    handler: (payload: SukuEventMap[K]) => void,
  ): SukuUnsubscribe;

  dispose(): Promise<void>;
}

export interface CreateSukuRuntimeOptions {
  /**
   * The transport to run on. Supplying one is how a mock replaces the
   * real bridge; the runtime never branches on which it has.
   */
  readonly transport: SukuTransport;
}

/**
 * One runtime per UI entry. Never share an instance between iframes.
 *
 * A runtime is single-use: once disposed it cannot be initialized again.
 * Callers that remount — React Strict Mode, for instance — create a new one.
 */
export function createSukuRuntime(options: CreateSukuRuntimeOptions): SukuRuntime {
  return new SukuRuntimeImpl(options.transport);
}

class SukuRuntimeImpl implements SukuRuntime {
  readonly #transport: SukuTransport;
  readonly #emitter = new Emitter<SukuEventMap>();
  readonly #forwarded: SukuUnsubscribe[] = [];

  #status: SukuRuntimeStatus = "uninitialized";
  #pending: Promise<void> | null = null;

  constructor(transport: SukuTransport) {
    this.#transport = transport;

    // Forward transport events before any connection is attempted, for the
    // same reason the bridge registers its own listeners early.
    for (const event of [
      "invocationchange",
      "hostcontextchange",
      "toolcancelled",
    ] as const) {
      this.#forwarded.push(
        this.#transport.on(event, (payload) => {
          this.#emitter.emit(event, payload);
        }),
      );
    }
  }

  get status(): SukuRuntimeStatus {
    return this.#status;
  }

  async initialize(): Promise<void> {
    switch (this.#status) {
      case "initializing":
      case "connecting":
        // A concurrent caller joins the in-flight attempt rather than
        // starting a second one.
        return this.#pending ?? Promise.resolve();
      case "ready":
        throw new SukuError("already_initialized", "Runtime is already initialized.");
      case "disposing":
      case "disposed":
        throw new SukuError("disposed", "Runtime has been disposed.");
      case "error":
      case "uninitialized":
        break;
    }

    this.#pending = this.#run();
    try {
      await this.#pending;
    } finally {
      this.#pending = null;
    }
  }

  getInvocation(): SukuInvocation | null {
    return this.#transport.getInvocation();
  }

  getHostContext(): McpUiHostContext | undefined {
    return this.#transport.getHostContext();
  }

  getCapabilities(): McpUiHostCapabilities | undefined {
    return this.#transport.getCapabilities();
  }

  async callTool<N extends SukuToolName>(
    name: N,
    args: SukuToolInput<N>,
    options?: SukuCallToolOptions,
  ): Promise<CallToolResult> {
    if (this.#status !== "ready") {
      throw new SukuError(
        "not_ready",
        `Cannot call "${name}" while the runtime is "${this.#status}".`,
      );
    }
    return this.#transport.callTool(
      name,
      args as Record<string, unknown>,
      options,
    );
  }

  subscribe<K extends keyof SukuEventMap>(
    event: K,
    handler: (payload: SukuEventMap[K]) => void,
  ): SukuUnsubscribe {
    return this.#emitter.on(event, handler);
  }

  async dispose(): Promise<void> {
    if (this.#status === "disposed" || this.#status === "disposing") return;

    this.#setStatus("disposing");
    for (const off of this.#forwarded.splice(0)) off();

    try {
      await this.#transport.close();
    } finally {
      this.#setStatus("disposed");
      this.#emitter.clear();
    }
  }

  async #run(): Promise<void> {
    this.#setStatus("initializing");
    try {
      this.#setStatus("connecting");
      await this.#transport.connect();
      this.#setStatus("ready");

      // The transport may have buffered an invocation while connecting.
      // Publish it so a subscriber that attached before initialize() is
      // not left waiting for an event that already happened.
      this.#emitter.emit("invocationchange", this.#transport.getInvocation());
    } catch (error) {
      const failure = SukuError.is(error)
        ? error
        : new SukuError("transport_failed", "Runtime failed to initialize.", {
            cause: error,
          });
      this.#setStatus("error", failure);
      throw failure;
    }
  }

  #setStatus(status: SukuRuntimeStatus, error?: SukuError): void {
    this.#status = status;
    this.#emitter.emit("statuschange", error ? { status, error } : { status });
  }
}
