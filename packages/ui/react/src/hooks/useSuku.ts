import type { SukuRuntime } from "@code4mk-dev/mcp-suku-core";
import { useContext } from "react";

import { SukuContext, type SukuContextValue } from "../context.js";

/** The Suku context. Throws outside a provider, which is always a mistake. */
export function useSuku(): SukuContextValue {
  const value = useContext(SukuContext);
  if (!value) {
    throw new Error(
      "useSuku() must be called inside a <SukuProvider>. Wrap your app's root in one.",
    );
  }
  return value;
}

/**
 * The runtime, once connected.
 *
 * Throws while the runtime is still connecting, so callers that need a
 * guaranteed-ready runtime do not have to narrow a nullable value. Use
 * `useSuku()` when you want to render a connecting or error state.
 */
export function useSukuRuntime(): SukuRuntime {
  const { runtime, status } = useSuku();
  if (!runtime) {
    throw new Error("The Suku runtime is not available yet.");
  }
  if (status !== "ready") {
    throw new Error(
      `The Suku runtime is "${status}". Render a fallback until it is "ready".`,
    );
  }
  return runtime;
}
