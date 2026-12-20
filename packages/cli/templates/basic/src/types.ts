import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export interface Greeting {
  readonly message: string;
  readonly language: string;
  readonly formal: boolean;
}

/**
 * The project's tool contract.
 *
 * Declaration merging into `SukuToolMap` types the tool name, its input
 * and its result everywhere: `useToolInvocation()`, `useMcpTool()` and
 * every fixture. A fixture that drifts from this is a compile error.
 */
declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    greet: {
      input: { name: string; formal?: boolean };
      result: Greeting;
    };
  }
}

/** Fails to compile if the declaration above stops taking effect. */
type _ToolsAreTyped = AssertToolsTyped<"greet">;
const _toolsAreTyped: _ToolsAreTyped = true;
void _toolsAreTyped;

export {};
