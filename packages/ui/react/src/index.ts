export { SukuContext, type SukuContextValue } from "./context.js";
export { SukuProvider, type SukuProviderProps } from "./SukuProvider.js";

export {
  useHasHostCapability,
  useHostCapabilities,
  useHostContext,
} from "./hooks/useHost.js";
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
  useHostStyleVariables,
  useViewState,
} from "@modelcontextprotocol/ext-apps/react";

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
