import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { useCallback, useRef, type ReactNode } from "react";

import { createMockRuntime, type MockRuntime } from "./runtime.js";
import type { MockTransportOptions } from "./transport.js";

export interface MockSukuProviderProps extends MockTransportOptions {
  children: ReactNode;
  /** Rendered until the runtime is ready. */
  fallback?: ReactNode;
  /**
   * Receives each runtime as it is created, for assertions in a test or
   * story. Strict Mode builds more than one, so this may be called twice;
   * the last one is the live one.
   */
  onRuntime?: (runtime: MockRuntime) => void;
}

/**
 * A `SukuProvider` backed by fixtures.
 *
 * For tests, stories, and standalone previews — never production.
 *
 * The runtime is supplied through `createRuntime` rather than `runtime`,
 * so `SukuProvider` owns it. That matters under Strict Mode: a runtime is
 * single-use, and the provider already knows to build a fresh one when
 * React remounts. Holding one here instead would hand the provider a
 * disposed runtime on the second mount.
 */
export function MockSukuProvider({
  children,
  fallback,
  onRuntime,
  ...options
}: MockSukuProviderProps): ReactNode {
  // Read through refs so fixtures defined inline do not rebuild the
  // runtime on every render.
  const latest = useRef({ options, onRuntime });
  latest.current = { options, onRuntime };

  const createRuntime = useCallback(() => {
    const runtime = createMockRuntime(latest.current.options);
    latest.current.onRuntime?.(runtime);
    return runtime;
  }, []);

  return (
    <SukuProvider createRuntime={createRuntime} fallback={fallback}>
      {children}
    </SukuProvider>
  );
}
