# @code4mk-dev/mcp-suku-core

Framework-independent runtime for [Suku](https://github.com/code4mk/mcp-apps-suku),
a React and TypeScript framework for building MCP Apps.

You usually do not install this directly — `@code4mk-dev/mcp-suku-react`
depends on it. Install it on its own to build a Suku runtime for a
framework other than React.

## What is in it

- **`SukuTransport`** — the seam the whole framework turns on. It has
  exactly two implementations: the real MCP Apps bridge, and the mock.
  Nothing above it branches on which one it has.
- **`createBridgeRuntime()`** — a runtime on the real bridge.
- **`InvocationTracker`** — assembles the tool call that opened a UI
  from the host's one-shot events, which the SDK does not buffer.
- **`SukuToolMap`** — the interface your project augments to type tool
  names, inputs and results.

## Typing your tools

```ts
import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_projects: {
      input: { status?: "active" | "archived" };
      result: { projects: Project[] };
    };
  }
}

// A misspelled key is not an error on its own — the entry simply fails
// to match and every result falls back to `unknown`. This makes that a
// compile error instead.
type _Check = AssertToolsTyped<"get_projects">;
const _check: _Check = true;
```

## Licence

MIT © code4mk
