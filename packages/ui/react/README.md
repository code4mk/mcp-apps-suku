# @code4mk-dev/mcp-suku-react

React bindings for [Suku](https://github.com/code4mk/mcp-apps-suku).

```bash
pnpm add @code4mk-dev/mcp-suku-react @code4mk-dev/mcp-suku-core
```

## Hooks

| Hook | What it gives you |
| --- | --- |
| `useToolInvocation()` | The tool call that **opened** this UI: its name, input and result |
| `useMcpTool(name)` | A follow-up call: `{ call, data, loading, error }` |
| `useHostContext()` | Theme, display mode, locale, safe areas |
| `useHostCapabilities()` | What the host supports. Never assume |
| `useSuku()` | The runtime and its status |

## The one thing to get right

Read the invocation; do not call the tool again on mount.

```tsx
export function ProjectsView() {
  // The host has already run the tool. This is its result.
  const invocation = useToolInvocation();
  const projects = invocation?.result?.structuredContent?.projects;

  // `useMcpTool` is for what happens *next* — a refresh, a search.
  const { call, loading } = useMcpTool("get_projects");

  if (!projects) return <p>Loading…</p>;
  return <List projects={projects} onRefresh={() => call({})} busy={loading} />;
}
```

Calling the tool again on mount is a second, redundant round trip, and
the most common mistake in an MCP App.

## The provider

```tsx
import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { createRuntime } from "virtual:suku/runtime";

createRoot(container).render(
  <StrictMode>
    <SukuProvider createRuntime={createRuntime}>
      <ProjectsView />
    </SukuProvider>
  </StrictMode>,
);
```

`createRuntime` comes from the virtual module, so this file names no
transport: the same code runs on fixtures in development and on the real
bridge in a build.

The provider disposes only a runtime it created. Pass a `runtime` you
own and it is left alone.

## Full reference

Every hook with its signature, the `SukuToolMap` typing, and the
patterns that use them:
[docs/mcp-suku-react.md](https://github.com/code4mk/mcp-apps-suku/blob/main/docs/mcp-suku-react.md).

## Licence

MIT © code4mk
