import { App, type McpUiAppCapabilities } from "@modelcontextprotocol/ext-apps";

import { BridgeTransport } from "./bridge.js";
import { createSukuRuntime, type SukuRuntime } from "./runtime.js";
import type { Implementation } from "./types.js";

export interface CreateBridgeRuntimeOptions {
  /** Identifies this app to the host. */
  readonly appInfo: Implementation;
  /** Capabilities this app provides. */
  readonly appCapabilities?: McpUiAppCapabilities;
  /**
   * Turn the SDK's timing and lifecycle warnings into errors.
   *
   * Defaults to true. Suku always registers listeners before connecting,
   * so a warning here means genuine misuse and should be loud.
   */
  readonly strict?: boolean;
  /** Let the SDK resize the frame to fit content. Defaults to true. */
  readonly autoResize?: boolean;
}

/**
 * Build a runtime on the real MCP Apps bridge.
 *
 * The transport is constructed first and registers its tool-notification
 * listeners immediately, so they are in place before `initialize()`
 * triggers the handshake. The SDK classes those as "one-shot" events and
 * warns when they are registered late, for exactly this reason.
 */
export function createBridgeRuntime(
  options: CreateBridgeRuntimeOptions,
): SukuRuntime {
  const app = new App(options.appInfo, options.appCapabilities ?? {}, {
    strict: options.strict ?? true,
    autoResize: options.autoResize ?? true,
  });

  return createSukuRuntime({
    transport: new BridgeTransport({ app }),
  });
}
