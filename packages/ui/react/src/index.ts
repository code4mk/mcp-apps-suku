export { SukuContext, type SukuContextValue } from "./context.js";
export { SukuProvider, type SukuProviderProps } from "./SukuProvider.js";

export {
  useHasHostCapability,
  useHostCapabilities,
  useHostContext,
} from "./hooks/useHost.js";
export { useHostStyles, type UseHostStylesOptions } from "./hooks/useHostStyles.js";
export { useMcpTool, type UseMcpToolResult } from "./hooks/useMcpTool.js";
export { useSuku, useSukuRuntime } from "./hooks/useSuku.js";
export {
  useToolInput,
  useToolInvocation,
  useToolResult,
} from "./hooks/useToolInvocation.js";

/**
 * Re-exported from the SDK rather than reimplemented. The official React
 * package already solves host styling, theming and resizing; Suku adds
 * the invocation buffer and the swappable runtime, not parallel versions
 * of what exists.
 */
export {
  useAutoResize,
  useDocumentTheme,
  useHostFonts,
  useViewState,
} from "@modelcontextprotocol/ext-apps/react";

/**
 * The SDK's own styling hook, re-exported under its own name.
 *
 * It takes an `App` instance, which Suku deliberately does not expose:
 * the runtime is the transport seam, and the mock has no `App` to give.
 * Prefer `useHostStyles()` above, which reads the host context and so
 * works on both transports. This is here for code that holds an `App`
 * directly.
 */
export { useHostStyleVariables } from "@modelcontextprotocol/ext-apps/react";

export type {
  CallToolResult,
  McpUiHostCapabilities,
  McpUiHostContext,
  SukuError,
  SukuInvocation,
  SukuRuntime,
  SukuRuntimeStatus,
  SukuToolInput,
  SukuToolMap,
  SukuToolName,
  SukuToolOutput,
} from "@code4mk-dev/mcp-suku-core";
