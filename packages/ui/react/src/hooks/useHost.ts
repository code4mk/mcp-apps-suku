import type {
  McpUiHostCapabilities,
  McpUiHostContext,
} from "@code4mk-dev/mcp-suku-core";
import { useCallback, useSyncExternalStore } from "react";

import { useSuku } from "./useSuku.js";

/**
 * Current host context — theme, display mode, locale, safe areas.
 *
 * Undefined before connection. The host sends partial updates, but the
 * runtime always reports a whole merged context.
 */
export function useHostContext(): McpUiHostContext | undefined {
  const { runtime } = useSuku();

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!runtime) return () => {};
      const offContext = runtime.subscribe("hostcontextchange", onChange);
      const offStatus = runtime.subscribe("statuschange", onChange);
      return () => {
        offContext();
        offStatus();
      };
    },
    [runtime],
  );

  const getSnapshot = useCallback(() => runtime?.getHostContext(), [runtime]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Capabilities the host provides.
 *
 * Never assume a capability exists: hosts differ, and an app must
 * degrade gracefully when one is missing.
 */
export function useHostCapabilities(): McpUiHostCapabilities | undefined {
  const { runtime } = useSuku();

  // Capabilities are negotiated once, during the handshake, so status is
  // the only thing that can change them.
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!runtime) return () => {};
      return runtime.subscribe("statuschange", onChange);
    },
    [runtime],
  );

  const getSnapshot = useCallback(() => runtime?.getCapabilities(), [runtime]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Whether the host advertises a given capability. */
export function useHasHostCapability(
  name: keyof McpUiHostCapabilities,
): boolean {
  const capabilities = useHostCapabilities();
  return Boolean(capabilities?.[name]);
}
