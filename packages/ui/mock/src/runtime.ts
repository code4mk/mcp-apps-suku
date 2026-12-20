import {
  createSukuRuntime,
  type CallToolResult,
  type McpUiHostCapabilities,
  type McpUiHostContext,
  type SukuCallToolOptions,
  type SukuEventMap,
  type SukuInvocation,
  type SukuRuntime,
  type SukuRuntimeStatus,
  type SukuToolInput,
  type SukuToolName,
  type SukuUnsubscribe,
} from "@code4mk-dev/mcp-suku-core";

import { MockTransport, type MockTransportOptions } from "./transport.js";
import type { RecordedCall, SukuLatency } from "./types.js";

/** A runtime backed by fixtures, plus controls for tests and the inspector. */
export interface MockRuntime extends SukuRuntime {
  /** Every call made, in order. Filtered by tool name when given. */
  calls(name?: string): readonly RecordedCall[];
  /** Clear recorded calls and rebuild state from the active scenario. */
  reset(): void;
  /** Switch scenario at runtime, as the dev inspector does. */
  setScenario(name?: string): Promise<void>;
  readonly scenario: string | undefined;
  /** Change host context as a real host would, emitting the same event. */
  emitHostContext(partial: McpUiHostContext): void;
  setLatency(latency: SukuLatency): void;
  setErrorRate(rate: number): void;
  /** Observe calls as they complete. Used by the dev inspector. */
  onCall(listener: (call: RecordedCall) => void): () => void;
  /** Arm a one-shot failure for whichever call comes next. */
  failNextCall(armed?: boolean): void;
  readonly failureArmed: boolean;
  setHostCapabilities(capabilities: McpUiHostCapabilities): void;
  /** Every scenario the fixtures declare, sorted. */
  readonly scenarios: readonly string[];
}

export type CreateMockRuntimeOptions = MockTransportOptions;

/**
 * Build a runtime that answers from fixtures, with no server and no host.
 *
 * The runtime above it is the same one the bridge uses: only the
 * transport differs. A component driven by this runs unchanged against
 * a real server.
 */
export function createMockRuntime(
  options: CreateMockRuntimeOptions = {},
): MockRuntime {
  const transport = new MockTransport(options);
  const runtime = createSukuRuntime({ transport });

  return {
    get status(): SukuRuntimeStatus {
      return runtime.status;
    },
    get scenario(): string | undefined {
      return transport.scenario;
    },
    get scenarios(): readonly string[] {
      return Object.keys(options.mocks?.scenarios ?? {}).sort();
    },
    get failureArmed(): boolean {
      return transport.failureArmed;
    },
    initialize: () => runtime.initialize(),
    getInvocation: (): SukuInvocation | null => runtime.getInvocation(),
    getHostContext: (): McpUiHostContext | undefined => runtime.getHostContext(),
    getCapabilities: (): McpUiHostCapabilities | undefined =>
      runtime.getCapabilities(),
    callTool: <N extends SukuToolName>(
      name: N,
      args: SukuToolInput<N>,
      callOptions?: SukuCallToolOptions,
    ): Promise<CallToolResult> => runtime.callTool(name, args, callOptions),
    subscribe: <K extends keyof SukuEventMap>(
      event: K,
      handler: (payload: SukuEventMap[K]) => void,
    ): SukuUnsubscribe => runtime.subscribe(event, handler),
    dispose: () => runtime.dispose(),

    calls: (name?: string) => transport.calls(name),
    reset: () => transport.reset(),
    setScenario: (name?: string) => transport.setScenario(name),
    emitHostContext: (partial: McpUiHostContext) =>
      transport.emitHostContext(partial),
    setLatency: (latency: SukuLatency) => transport.setLatency(latency),
    setErrorRate: (rate: number) => transport.setErrorRate(rate),
    onCall: (listener: (call: RecordedCall) => void) => transport.onCall(listener),
    failNextCall: (armed?: boolean) => transport.failNextCall(armed),
    setHostCapabilities: (capabilities: McpUiHostCapabilities) =>
      transport.setHostCapabilities(capabilities),
  };
}
