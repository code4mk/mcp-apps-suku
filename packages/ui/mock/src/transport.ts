import {
  Emitter,
  InvocationTracker,
  SukuError,
  validateToolResult,
  type CallToolResult,
  type McpUiHostCapabilities,
  type McpUiHostContext,
  type SukuCallToolOptions,
  type SukuEventMap,
  type SukuInvocation,
  type SukuTransport,
  type SukuUnsubscribe,
  type Tool,
} from "@code4mk-dev/mcp-suku-core";

import {
  buildHostContext,
  delayFor,
  fixtureToResult,
  resolveFixture,
  sleep,
} from "./resolve.js";
import type { SukuInvocationFixture, SukuLatency } from "./types.js";
import type { RecordedCall, SukuMocks } from "./types.js";

export interface MockTransportOptions {
  readonly mocks?: SukuMocks;
  /**
   * Override the invocation for this runtime.
   *
   * Rendering one tool's UI with a given input is the common case in a
   * test or a story, and editing the whole fixtures object to do it is
   * needless friction. `null` exercises the standalone path.
   */
  readonly invocation?: SukuInvocationFixture | null;
  readonly scenario?: string;
  readonly latency?: SukuLatency;
  readonly errorRate?: number;
  /** Reject calls to tools with no fixture. Default true. */
  readonly strict?: boolean;
  /** Injectable for deterministic tests. Defaults to Math.random. */
  readonly random?: () => number;
}

/**
 * A transport that resolves calls from fixtures, in-process.
 *
 * It implements the same `SukuTransport` contract as the bridge and adds
 * no public surface the runtime consumes, so component code cannot tell
 * which one it is running on. There is no simulated `postMessage`,
 * framing or wire format: this substitutes the transport, not the
 * protocol.
 */
export class MockTransport implements SukuTransport {
  readonly kind = "custom" as const;

  readonly #emitter = new Emitter<SukuEventMap>();
  readonly #tracker = new InvocationTracker();
  readonly #recorded: RecordedCall[] = [];
  readonly #random: () => number;

  #mocks: SukuMocks;
  readonly #hasInvocationOverride: boolean;
  readonly #invocationOverride: SukuInvocationFixture | null;
  #scenario: string | undefined;
  #latency: SukuLatency;
  #errorRate: number;
  #strict: boolean;

  readonly #watchers = new Set<(call: RecordedCall) => void>();
  #failNext = false;
  #context: McpUiHostContext = {};
  #capabilities: McpUiHostCapabilities = {};
  #connected = false;
  #closed = false;
  #abort = new AbortController();

  constructor(options: MockTransportOptions = {}) {
    this.#mocks = options.mocks ?? {};
    // `in`, not a truthiness check: an explicit null means "no
    // invocation", which is different from not specifying one.
    this.#hasInvocationOverride = "invocation" in options;
    this.#invocationOverride = options.invocation ?? null;
    this.#scenario = options.scenario;
    this.#latency = options.latency ?? 0;
    this.#errorRate = options.errorRate ?? 0;
    this.#strict = options.strict ?? true;
    this.#random = options.random ?? Math.random;
  }

  async connect(): Promise<void> {
    if (this.#closed) throw new SukuError("disposed", "Transport is closed.");
    if (this.#connected) return;
    this.#connected = true;
    await this.#applyScenario();
  }

  getInvocation(): SukuInvocation | null {
    return this.#tracker.snapshot();
  }

  getHostContext(): McpUiHostContext | undefined {
    return this.#connected ? this.#context : undefined;
  }

  getCapabilities(): McpUiHostCapabilities | undefined {
    return this.#connected ? this.#capabilities : undefined;
  }

  async callTool(
    name: string,
    args: Record<string, unknown>,
    options?: SukuCallToolOptions,
  ): Promise<CallToolResult> {
    if (this.#closed) throw new SukuError("disposed", "Transport is closed.");
    if (!this.#connected) {
      throw new SukuError("not_ready", `Cannot call "${name}" before connecting.`);
    }

    const at = Date.now();
    const record = (call: Omit<RecordedCall, "durationMs">): RecordedCall => {
      const entry = { ...call, durationMs: Date.now() - at };
      this.#recorded.push(entry);
      for (const watcher of [...this.#watchers]) watcher(entry);
      return entry;
    };

    const fixture = await resolveFixture(this.#mocks, this.#scenario, name, args);

    if (!fixture) {
      const message =
        `No fixture for tool "${name}". Add one to your mocks, ` +
        `or set strict to false to return an empty result.`;
      if (this.#strict) {
        record({ name, args, at, error: message });
        throw new SukuError("tool_call_failed", message);
      }
      console.warn(`[suku] ${message}`);
      const empty: CallToolResult = { content: [] };
      record({ name, args, at, result: empty });
      return empty;
    }

    const signal = anySignal(options?.signal, this.#abort.signal);
    try {
      await sleep(delayFor(fixture.latency ?? this.#latency, this.#random), signal);
    } catch {
      throw new SukuError("cancelled", `Call to "${name}" was aborted.`);
    }

    // An armed one-shot failure fires first, so the inspector's toggle
    // is predictable regardless of the configured rate.
    if (this.#failNext) {
      this.#failNext = false;
      const message = `Forced failure for "${name}".`;
      record({ name, args, at, error: message });
      throw new SukuError("tool_call_failed", message);
    }

    if (this.#errorRate > 0 && this.#random() < this.#errorRate) {
      const message = `Simulated failure for "${name}".`;
      record({ name, args, at, error: message });
      throw new SukuError("tool_call_failed", message);
    }

    // The same check the bridge runs on a real server's answer. A
    // fixture that could not have come from a real server should fail
    // here, in development, rather than pass locally and fail live.
    const result = validateToolResult(name, fixtureToResult(fixture));
    record({ name, args, at, result });

    if (fixture.isError) {
      // An error fixture produces the same error type a real failure
      // would, so error-handling code is exercised identically.
      throw new SukuError("tool_call_failed", textOf(result) || `Tool "${name}" failed.`);
    }

    return result;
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
    this.#connected = false;
    this.#abort.abort();
    this.#watchers.clear();
    this.#emitter.clear();
  }

  // ---- Controls, for tests, stories and the dev inspector ----

  calls(name?: string): readonly RecordedCall[] {
    return name ? this.#recorded.filter((c) => c.name === name) : [...this.#recorded];
  }

  /** Observe calls as they complete. Used by the dev inspector. */
  onCall(listener: (call: RecordedCall) => void): () => void {
    this.#watchers.add(listener);
    return () => this.#watchers.delete(listener);
  }

  /** Arm a one-shot failure for whichever call comes next. */
  failNextCall(armed = true): void {
    this.#failNext = armed;
  }

  get failureArmed(): boolean {
    return this.#failNext;
  }

  setHostCapabilities(capabilities: McpUiHostCapabilities): void {
    this.#capabilities = capabilities;
    this.#emitter.emit("hostcontextchange", this.#context);
  }

  reset(): void {
    this.#failNext = false;
    this.#recorded.length = 0;
    this.#tracker.reset();
    void this.#applyScenario();
  }

  async setScenario(name?: string): Promise<void> {
    this.#scenario = name;
    this.#tracker.reset();
    await this.#applyScenario();
  }

  get scenario(): string | undefined {
    return this.#scenario;
  }

  setLatency(latency: SukuLatency): void {
    this.#latency = latency;
  }

  setErrorRate(rate: number): void {
    this.#errorRate = Math.min(1, Math.max(0, rate));
  }

  setStrict(strict: boolean): void {
    this.#strict = strict;
  }

  setMocks(mocks: SukuMocks): void {
    this.#mocks = mocks;
    void this.#applyScenario();
  }

  /** Change host context as a real host would, emitting the same event. */
  emitHostContext(partial: McpUiHostContext): void {
    this.#context = { ...this.#context, ...partial };
    this.#emitter.emit("hostcontextchange", this.#context);
  }

  async #applyScenario(): Promise<void> {
    const scenario = this.#scenario ? this.#mocks.scenarios?.[this.#scenario] : undefined;

    this.#context = buildHostContext(this.#mocks.host, scenario?.host);
    this.#capabilities =
      scenario?.host?.capabilities ?? this.#mocks.host?.capabilities ?? {};

    // `invocation: null` is meaningful — it exercises the no-invocation
    // path — so distinguish it from "not specified" at every level.
    const fixture = this.#hasInvocationOverride
      ? this.#invocationOverride
      : scenario && "invocation" in scenario
        ? scenario.invocation
        : this.#mocks.invocation;

    if (fixture) {
      this.#tracker.setHostContext({
        ...this.#context,
        toolInfo: { id: fixture.requestId ?? 1, tool: toolFor(fixture.toolName) },
      });
      if (fixture.input) this.#tracker.setInput(fixture.input);

      // Default the rendered result to the tool's own fixture, so the
      // initial data and a later explicit call agree by construction.
      const result =
        fixture.result ??
        (await resolveFixture(
          this.#mocks,
          this.#scenario,
          fixture.toolName,
          fixture.input ?? {},
        ));
      if (result) this.#tracker.setResult(fixtureToResult(result));
    }

    this.#emitter.emit("hostcontextchange", this.#context);
    this.#emitter.emit("invocationchange", this.#tracker.snapshot());
  }
}

function toolFor(name: string): Tool {
  return { name, inputSchema: { type: "object" } };
}

function textOf(result: CallToolResult): string {
  for (const block of result.content) {
    if (block.type === "text") return block.text;
  }
  return "";
}

function anySignal(
  a: AbortSignal | undefined,
  b: AbortSignal,
): AbortSignal {
  if (!a) return b;
  const controller = new AbortController();
  const forward = (): void => controller.abort();
  if (a.aborted || b.aborted) controller.abort();
  a.addEventListener("abort", forward, { once: true });
  b.addEventListener("abort", forward, { once: true });
  return controller.signal;
}
