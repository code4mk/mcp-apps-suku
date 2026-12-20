import type { AppEventMap } from "@modelcontextprotocol/ext-apps";

import { Emitter } from "./emitter.js";
import { SukuError } from "./errors.js";
import { validateToolResult } from "./result.js";
import { InvocationTracker } from "./invocation.js";
import type { SukuTransport } from "./transport.js";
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
 * The subset of the SDK's `App` the bridge uses.
 *
 * Narrowing it here keeps the bridge testable without a live host, and
 * documents exactly how much of the SDK Suku depends on.
 */
export interface AppLike {
  connect(transport?: never, options?: never): Promise<void>;
  close(): Promise<void>;
  addEventListener<K extends keyof AppEventMap>(
    event: K,
    handler: (params: AppEventMap[K]) => void,
  ): void;
  removeEventListener<K extends keyof AppEventMap>(
    event: K,
    handler: (params: AppEventMap[K]) => void,
  ): void;
  getHostContext(): McpUiHostContext | undefined;
  getHostCapabilities(): McpUiHostCapabilities | undefined;
  callServerTool(
    params: { name: string; arguments?: Record<string, unknown> },
    options?: { signal?: AbortSignal },
  ): Promise<CallToolResult>;
}

export interface BridgeTransportOptions {
  /** A connected or connectable `App` from `@modelcontextprotocol/ext-apps`. */
  readonly app: AppLike;
  /** Passed to `app.connect()`. Defaults to the SDK's own default transport. */
  readonly connect?: () => Promise<void>;
}

/**
 * Transport over the official MCP Apps SDK.
 *
 * Listener registration happens in the constructor, strictly before
 * `connect()` is ever called, because the SDK does not buffer tool
 * notifications. See docs/decisions/0001-sdk-assessment.md.
 */
export class BridgeTransport implements SukuTransport {
  readonly kind = "bridge" as const;

  readonly #app: AppLike;
  readonly #connect: () => Promise<void>;
  readonly #tracker = new InvocationTracker();
  readonly #emitter = new Emitter<SukuEventMap>();
  readonly #detach: Array<() => void> = [];

  #connected = false;
  #closed = false;
  #connecting: Promise<void> | null = null;

  constructor(options: BridgeTransportOptions) {
    this.#app = options.app;
    this.#connect = options.connect ?? (() => options.app.connect());

    // Registered before connect(). Moving this into connect() would
    // reintroduce the race this class exists to close.
    this.#listen("toolinput", (params) => {
      this.#tracker.setInput(params.arguments);
      this.#publishInvocation();
    });

    this.#listen("toolinputpartial", (params) => {
      this.#tracker.setPartialInput(params.arguments);
      this.#publishInvocation();
    });

    this.#listen("toolresult", (params) => {
      this.#tracker.setResult(params);
      this.#publishInvocation();
    });

    this.#listen("toolcancelled", (params) => {
      this.#tracker.setCancelled(params);
      this.#publishInvocation();
      this.#emitter.emit("toolcancelled", params);
    });

    // The notification carries only changed fields, but `App` merges them
    // into its stored context before dispatching. Read the merged value so
    // consumers always see a whole context, never a fragment.
    this.#listen("hostcontextchanged", (partial) => {
      const context = this.#app.getHostContext() ?? partial;
      this.#tracker.setHostContext(context);
      this.#publishInvocation();
      this.#emitter.emit("hostcontextchange", context);
    });
  }

  async connect(): Promise<void> {
    if (this.#closed) {
      throw new SukuError("disposed", "Transport is closed.");
    }
    if (this.#connected) return;
    if (this.#connecting) return this.#connecting;

    this.#connecting = this.#openConnection();
    try {
      await this.#connecting;
    } finally {
      this.#connecting = null;
    }
  }

  getInvocation(): SukuInvocation | null {
    return this.#tracker.snapshot();
  }

  async callTool(
    name: string,
    args: Record<string, unknown>,
    options?: SukuCallToolOptions,
  ): Promise<CallToolResult> {
    if (this.#closed) {
      throw new SukuError("disposed", "Transport is closed.");
    }
    if (!this.#connected) {
      throw new SukuError("not_ready", `Cannot call "${name}" before connecting.`);
    }
    if (options?.signal?.aborted) {
      throw new SukuError("cancelled", `Call to "${name}" was aborted.`);
    }

    try {
      // Validated here rather than returned raw, so a server that does
      // not keep to the schema fails with a message naming the tool
      // and the field, not somewhere later in a component.
      return validateToolResult(
        name,
        await this.#app.callServerTool(
          { name, arguments: args },
          options?.signal ? { signal: options.signal } : undefined,
        ),
      );
    } catch (error) {
      if (options?.signal?.aborted) {
        throw new SukuError("cancelled", `Call to "${name}" was aborted.`, {
          cause: error,
        });
      }
      // A SukuError is already this package's own, with a code and a
      // message that says what went wrong. Re-wrapping it would replace
      // "returned a content block at index 0 with no type string" with
      // a bare "failed", which is how a precise error becomes a
      // debugging session.
      if (SukuError.is(error)) throw error;

      throw new SukuError("tool_call_failed", `Tool "${name}" failed.`, {
        cause: error,
      });
    }
  }

  getHostContext(): McpUiHostContext | undefined {
    return this.#app.getHostContext();
  }

  getCapabilities(): McpUiHostCapabilities | undefined {
    return this.#app.getHostCapabilities();
  }

  on<K extends keyof SukuEventMap>(
    event: K,
    handler: (payload: SukuEventMap[K]) => void,
  ): SukuUnsubscribe {
    return this.#emitter.on(event, handler);
  }

  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;

    for (const detach of this.#detach.splice(0)) detach();
    this.#emitter.clear();

    // A connect may still be in flight — React Strict Mode unmounts
    // before it settles. Closing now would leave the App connected with
    // nothing left to close it, so wait for the handshake to finish
    // first. Its failure is irrelevant here; we are tearing down.
    if (this.#connecting) {
      await this.#connecting.catch(() => undefined);
    }

    if (this.#connected) {
      this.#connected = false;
      await this.#app.close();
    }
  }

  async #openConnection(): Promise<void> {
    try {
      await this.#connect();
    } catch (error) {
      throw new SukuError("transport_failed", "Failed to connect to the host.", {
        cause: error,
      });
    }

    this.#connected = true;

    // Identity arrives with the initialize handshake rather than as an
    // event, so pull it once the connection is up.
    this.#tracker.setHostContext(this.#app.getHostContext());

    // Closed mid-handshake: close() is waiting on this and will tear the
    // connection down, so do not announce state nobody should act on.
    if (this.#closed) return;
    this.#publishInvocation();
  }

  #listen<K extends keyof AppEventMap>(
    event: K,
    handler: (params: AppEventMap[K]) => void,
  ): void {
    this.#app.addEventListener(event, handler);
    this.#detach.push(() => this.#app.removeEventListener(event, handler));
  }

  #publishInvocation(): void {
    this.#emitter.emit("invocationchange", this.#tracker.snapshot());
  }
}
