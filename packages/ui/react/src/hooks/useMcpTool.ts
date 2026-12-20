import {
  SukuError,
  type CallToolResult,
  type SukuToolInput,
  type SukuToolName,
  type SukuToolOutput,
} from "@code4mk-dev/mcp-suku-core";
import { useCallback, useEffect, useRef, useState } from "react";

import { useSuku } from "./useSuku.js";

export interface UseMcpToolResult<N extends SukuToolName> {
  /** Invoke the tool. Resolves with the raw MCP result, or rejects. */
  call: (args: SukuToolInput<N>) => Promise<CallToolResult>;
  /** The latest result, or null before the first call. */
  data: CallToolResult | null;
  /** `data.structuredContent`, typed from the tool map when declared. */
  structured: SukuToolOutput<N> | undefined;
  loading: boolean;
  error: SukuError | null;
  reset: () => void;
}

interface State {
  data: CallToolResult | null;
  loading: boolean;
  error: SukuError | null;
}

const IDLE: State = { data: null, loading: false, error: null };

/**
 * Invoke a tool **from the app** — a refresh, a mutation, a search.
 *
 * Not for the data this UI was rendered with: that is already available
 * through {@link useToolInvocation}, with no round trip.
 *
 * Overlapping calls are safe. Only the most recent one may write state,
 * so a slow earlier response cannot overwrite a newer one. Every call
 * still resolves or rejects for its own caller.
 */
export function useMcpTool<N extends SukuToolName>(name: N): UseMcpToolResult<N> {
  const { runtime } = useSuku();
  const [state, setState] = useState<State>(IDLE);

  const latestCall = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Abandon any in-flight call: its result must not set state on an
      // unmounted component, and must not be mistaken for a later one.
      latestCall.current += 1;
    };
  }, []);

  const call = useCallback(
    async (args: SukuToolInput<N>): Promise<CallToolResult> => {
      if (!runtime) {
        throw new SukuError("not_ready", `Cannot call "${name}" before the runtime exists.`);
      }

      const ticket = ++latestCall.current;
      const isCurrent = (): boolean => mounted.current && latestCall.current === ticket;

      if (isCurrent()) setState({ data: null, loading: true, error: null });

      try {
        const result = await runtime.callTool(name, args);
        if (isCurrent()) setState({ data: result, loading: false, error: null });
        return result;
      } catch (cause) {
        const failure = SukuError.is(cause)
          ? cause
          : new SukuError("tool_call_failed", `Tool "${name}" failed.`, { cause });
        if (isCurrent()) setState({ data: null, loading: false, error: failure });
        throw failure;
      }
    },
    [runtime, name],
  );

  const reset = useCallback(() => {
    latestCall.current += 1;
    setState(IDLE);
  }, []);

  return {
    call,
    data: state.data,
    structured: state.data?.structuredContent as SukuToolOutput<N> | undefined,
    loading: state.loading,
    error: state.error,
    reset,
  };
}
