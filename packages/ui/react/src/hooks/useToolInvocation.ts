import type { SukuInvocation } from "@code4mk-dev/mcp-suku-core";
import { useCallback, useSyncExternalStore } from "react";

import { useSuku } from "./useSuku.js";

/**
 * The tool call that caused this UI to render.
 *
 * **This is where a UI's initial data comes from.** A UI resource is
 * rendered in response to a tool call, and that call's result is already
 * available. Fetching it again with `useMcpTool` in an effect adds a
 * round trip and an avoidable empty-state flash.
 *
 * Returns `null` when no tool call produced this view — a standalone
 * preview, or a `global` / `thread` entrypoint. That is a normal state,
 * not an error.
 *
 * `toolName` is `undefined` when the host never sent `toolInfo`, which
 * the specification permits. The data arrives either way, so a view that
 * renders one tool's result should read `result` and ignore the name.
 *
 * Narrow on `toolName` when several tools share one UI resource, and keep
 * a `default` for the host that did not name the call:
 *
 * ```tsx
 * const invocation = useToolInvocation();
 * if (!invocation) return <EmptyState />;
 * switch (invocation.toolName) {
 *   case "delete_project": return <ProjectDeleted input={invocation.input} />;
 *   default:               return <ProjectView data={invocation.result} />;
 * }
 * ```
 *
 * Reads through `useSyncExternalStore` over the runtime's buffer. The
 * buffer is why a component mounting long after the host sent its
 * notification still sees the data: the SDK does not replay events.
 */
export function useToolInvocation(): SukuInvocation | null {
  const { runtime } = useSuku();

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!runtime) return () => {};
      return runtime.subscribe("invocationchange", onChange);
    },
    [runtime],
  );

  // The tracker returns a stable reference until something actually
  // changes, so this does not loop.
  const getSnapshot = useCallback(
    () => runtime?.getInvocation() ?? null,
    [runtime],
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** The arguments the invoking tool was called with, if any. */
export function useToolInput(): Record<string, unknown> | undefined {
  const invocation = useToolInvocation();
  return invocation?.input ?? invocation?.partialInput;
}

/** The invoking tool's result, if it has arrived. */
export function useToolResult(): SukuInvocation["result"] {
  return useToolInvocation()?.result ?? null;
}
