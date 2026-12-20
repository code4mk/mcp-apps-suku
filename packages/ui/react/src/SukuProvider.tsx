import {
  createBridgeRuntime,
  SukuError,
  type Implementation,
  type SukuRuntime,
  type SukuRuntimeStatus,
} from "@code4mk-dev/mcp-suku-core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { SukuContext, type SukuContextValue } from "./context.js";

export interface SukuProviderProps {
  children: ReactNode;

  /**
   * Use this runtime instead of creating one.
   *
   * This is how a mock runtime, or a test harness, replaces the real
   * bridge. The provider does **not** dispose a runtime it did not
   * create: the owner does. See the note on ownership below.
   */
  runtime?: SukuRuntime;

  /** Build the runtime. Used once, on mount. */
  createRuntime?: () => SukuRuntime;

  /** Identifies this app to the host, when the default bridge is used. */
  appInfo?: Implementation;

  /** Rendered until the runtime is ready. Children render immediately if omitted. */
  fallback?: ReactNode;
}

const DEFAULT_APP_INFO: Implementation = { name: "suku-app", version: "0.0.0" };

/**
 * Creates, initializes, and owns a runtime for one UI entry.
 *
 * **Ownership.** The provider disposes only a runtime it created. A
 * runtime passed through `runtime` belongs to the caller, because
 * disposing it would make the component unmountable in practice: a
 * runtime is single-use, so a disposed one cannot be revived on the
 * next mount.
 *
 * **Strict Mode.** React double-invokes effects in development, so this
 * runs mount → cleanup → mount. An owned runtime is disposed and a fresh
 * one built, which is correct because runtimes are single-use. A
 * borrowed runtime is left alone and is only initialized if it is not
 * already connected.
 */
export function SukuProvider({
  children,
  runtime: external,
  createRuntime,
  appInfo,
  fallback,
}: SukuProviderProps): ReactNode {
  const [runtime, setRuntime] = useState<SukuRuntime | null>(external ?? null);
  const [status, setStatus] = useState<SukuRuntimeStatus>(
    external?.status ?? "uninitialized",
  );
  const [error, setError] = useState<SukuError | null>(null);

  // Captured per render so the effect can read the latest without taking
  // them as dependencies: a runtime belongs to an entry and is built once,
  // and inline props would otherwise rebuild it on every render.
  const latest = useRef({ createRuntime, appInfo });
  latest.current = { createRuntime, appInfo };

  useEffect(() => {
    let active = true;
    const borrowed = external !== undefined;
    const instance =
      external ??
      latest.current.createRuntime?.() ??
      createBridgeRuntime({ appInfo: latest.current.appInfo ?? DEFAULT_APP_INFO });

    setRuntime(instance);
    setStatus(instance.status);
    setError(null);

    const unsubscribe = instance.subscribe("statuschange", (change) => {
      if (!active) return;
      setStatus(change.status);
      setError(change.error ? toSukuError(change.error) : null);
    });

    // Initialization belongs in an effect, never in render. A borrowed
    // runtime may already be connected, in which case leave it alone.
    if (instance.status === "uninitialized" || instance.status === "error") {
      void instance.initialize().catch((cause: unknown) => {
        // The statuschange listener already carries the failure into
        // state; swallow here so the rejection is not unhandled.
        if (!active) return;
        setError(
          SukuError.is(cause)
            ? cause
            : new SukuError("transport_failed", "Runtime failed to initialize.", {
                cause,
              }),
        );
      });
    }

    return () => {
      active = false;
      unsubscribe();
      if (!borrowed) {
        instance.dispose().catch((cause: unknown) => {
          // Nothing is left to render this into, but a teardown that
          // fails silently leaves a connected host with no owner.
          console.error("[suku] Failed to dispose the runtime.", cause);
        });
      }
    };
  }, [external]);

  const value = useMemo<SukuContextValue>(
    () => ({ runtime, status, error }),
    [runtime, status, error],
  );

  return (
    <SukuContext.Provider value={value}>
      {fallback !== undefined && status !== "ready" ? fallback : children}
    </SukuContext.Provider>
  );
}

function toSukuError(error: { name: string; message: string; code: string }): SukuError {
  return SukuError.is(error)
    ? error
    : new SukuError("transport_failed", error.message);
}
