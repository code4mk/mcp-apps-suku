# @code4mk-dev/mcp-suku-react

React hooks for MCP Apps: reading the tool call that opened your UI,
calling tools, and asking the host what it supports.

Everything the package exports, the types behind it, and the patterns
worth copying. New to Suku? Start with the [usage guide](usage.md);
this is the reference you come back to.

## Contents

- [The one thing to understand first](#the-one-thing-to-understand-first)
- [Setting up a view](#setting-up-a-view)
- [Reading the invocation](#reading-the-invocation)
- [Calling a tool yourself](#calling-a-tool-yourself)
- [Matching the host's theme](#matching-the-hosts-theme)
- [Host context and capabilities](#host-context-and-capabilities)
- [Runtime and status](#runtime-and-status)
- [Re-exported from the SDK](#re-exported-from-the-sdk)
- [Typing your tools](#typing-your-tools)
- [Patterns](#patterns)
- [Mistakes this API makes easy to avoid](#mistakes-this-api-makes-easy-to-avoid)

## The one thing to understand first

**Your UI opens because a tool was called. It is reading that call's
result, not making one.**

A host calls `get_projects`, the tool returns, the host opens the UI
resource that tool is associated with. By the time your component
mounts, the work is done and the answer is waiting.

```tsx
const invocation = useToolInvocation();
const projects = invocation?.result?.structuredContent?.projects;
```

Calling `get_projects` again on mount is a second round trip for data
you already have. It is the most common mistake, and it looks like
working code.

Call a tool when the **user** does something — a refresh button, a
filter, a save. Not to populate the first render.

## Setting up a view

### `<SukuProvider>`

Wrap your entry's root once. The scaffolded entry already does.

```tsx
import { SukuProvider } from "@code4mk-dev/mcp-suku-react";

createRoot(document.getElementById("root")!).render(
  <SukuProvider>
    <ProjectsView />
  </SukuProvider>,
);
```

Each provider owns one runtime. Two providers on a page are two
independent runtimes, and a call through one is invisible to the other —
asserted by a test, because sharing them by accident would be worse.

## Reading the invocation

### `useToolInvocation(): SukuInvocation | null`

The whole invocation, or `null` before the host has said anything.

```ts
interface SukuInvocation {
  readonly tool: Tool;              // full definition, from hostContext.toolInfo
  readonly toolName: string;        // alias for tool.name
  readonly requestId: RequestId | undefined;
  readonly input: Record<string, unknown> | undefined;
  readonly partialInput: Record<string, unknown> | undefined;
  readonly result: CallToolResult | null;
  readonly cancelled: { reason?: string } | null;
}
```

`tool` is how one UI serves several tools: read `toolName` and branch.

### `useToolInput(): Record<string, unknown> | undefined`

The arguments the tool was called with — `input` if it has arrived,
otherwise `partialInput` while the host is still streaming them.

```tsx
const input = useToolInput();
return <h1>Projects: {String(input?.status ?? "all")}</h1>;
```

Partial input lets you render a heading before the result exists. Treat
it as provisional; `input` supersedes it.

### `useToolResult(): CallToolResult | null`

Shorthand for `useToolInvocation()?.result ?? null`.

```tsx
const result = useToolResult();
if (!result) return <Skeleton />;
if (result.isError) return <Error blocks={result.content} />;
return <Projects data={result.structuredContent} />;
```

**Why these are buffered.** The host sends `toolinput`, `toolinputpartial`,
`toolresult` and the cancellation notice exactly once each, and may send
them before React has mounted anything. The SDK does not buffer them.
Suku's runtime does, so a hook that subscribes late still sees what it
missed. Without that, a slow first render loses the result permanently.

## Calling a tool yourself

### `useMcpTool<N>(name: N): UseMcpToolResult<N>`

For user-initiated calls.

```ts
interface UseMcpToolResult<N> {
  call: (args: SukuToolInput<N>) => Promise<CallToolResult>;
  data: CallToolResult | null;
  structured: SukuToolOutput<N> | undefined;
  loading: boolean;
  error: SukuError | null;
  reset: () => void;
}
```

```tsx
function RefreshButton() {
  const { call, loading, error } = useMcpTool("get_projects");

  return (
    <>
      <button onClick={() => call({ status: "active" })} disabled={loading}>
        {loading ? "Refreshing…" : "Refresh"}
      </button>
      {error && <p role="alert">{error.message}</p>}
    </>
  );
}
```

Overlapping calls resolve to the last one started, not the last one to
return — a slow first request cannot overwrite a fast second.

`error` is a `SukuError`, which carries a `code` and a message that says
what actually went wrong, including result-shape failures.

## Matching the host's theme

### `useHostStyles(options?)`

Call it once at the root of each entry. Every template does.

```tsx
function View() {
  useHostStyles();
  // …
}
```

Three things happen, and all three are needed for a UI to look like it
belongs in the host rather than like an embedded iframe:

1. `data-theme` is set to `"light"` or `"dark"` from the host's theme.
   That is what CSS, and Tailwind's `dark:` variant, select on. Without
   it a UI follows `prefers-color-scheme` — the **operating system** —
   and renders light inside a host the user set to dark.
2. `color-scheme` is set to match, so the browser themes scrollbars and
   form controls and the CSS `light-dark()` function resolves correctly.
3. Every variable in `hostContext.styles.variables` is applied to the
   document element: `--color-background-primary`, `--color-text-primary`,
   `--font-sans` and the rest of the names the MCP Apps spec defines.

Everything is reverted on unmount, so two entries sharing a document
cannot leave each other's colours behind.

```ts
useHostStyles({ target: element, attribute: "data-theme" });
```

`target` defaults to the document element, which is almost always what
you want: theming only your own card leaves the page behind it unthemed,
so a dark host shows a white border around a dark UI.

**It works on both transports**, because it reads the host context
rather than the SDK's `App` — the runtime does not expose one, and the
mock has none. So a fixture can supply the theme, and host theming is
something you can see without a host:

```ts
export default defineMocks({ host: { theme: "dark" } });
```

The SDK's own `useHostStyleVariables(app, context)` is re-exported under
its own name for code that holds an `App` directly.

## Host context and capabilities

### `useHostContext(): McpUiHostContext | undefined`

What the host told you about itself: theme, locale, `toolInfo`, and
whatever else it chose to send.

### `useHostCapabilities(): McpUiHostCapabilities | undefined`

Negotiated once during the handshake, so this does not change afterwards.

### `useHasHostCapability(name): boolean`

```tsx
const canOpenLinks = useHasHostCapability("openLink");
return canOpenLinks ? <a href={url}>Open</a> : <code>{url}</code>;
```

Hosts differ, and a capability you assume is a blank screen somewhere
else. Check, then degrade — never hide the information entirely.

## Runtime and status

### `useSuku(): SukuContextValue`

The runtime and its status. Throws outside a provider, with a message
saying so.

### `useSukuRuntime(): SukuRuntime`

The runtime alone, throwing if it is not ready. Use it when you cannot
sensibly render without one.

### Status

```ts
type SukuRuntimeStatus =
  | "uninitialized" | "initializing" | "connecting"
  | "ready" | "error" | "disposing" | "disposed";
```

Branch on `"ready"` and `"error"`; treat the rest as not-yet. Listing
every pre-ready state in a component is detail that will change.

```tsx
const { status } = useSuku();
if (status === "error") return <p role="alert">Could not reach the host.</p>;
if (status !== "ready") return <Skeleton />;
```

## Re-exported from the SDK

Re-exported rather than reimplemented — the official React package
already solves these, and a parallel version would be one more thing to
keep in step:

| Hook | What it does |
| --- | --- |
| `useAutoResize()` | Keeps the iframe sized to your content |
| `useDocumentTheme()` | The host's light/dark preference |
| `useHostFonts()` | The host's font stack |
| `useViewState()` | State the host persists across renders |

`useAutoResize()` is close to mandatory: without it your UI is whatever
height the host guessed.

```tsx
function ProjectsView() {
  useAutoResize();
  useHostStyleVariables();
  // …
}
```

## Typing your tools

By default every tool name is a `string` and every result is `unknown`.
Declare a tool map and the hooks sharpen — no generics at call sites.

```ts
// src/types.ts
import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_projects: {
      input: { status?: "active" | "archived" };
      result: { projects: Project[] };
    };
  }
}

// Fails to compile if the declaration above stops being picked up.
export type _Typed = AssertToolsTyped<"get_projects">;
```

The keys are exactly `input` and `result`. Anything else type-checks and
does nothing — which is why `AssertToolsTyped` exists. Use it. A tool
map that has silently stopped applying looks identical to one that works
until a wrong field name reaches a host.

Make sure TypeScript sees the file: it must be in your `tsconfig.json`
`include`, and the entry must import it (directly or not).

Once declared:

| Type | Is |
| --- | --- |
| `SukuToolName` | `"get_projects" \| …` instead of `string` |
| `SukuToolInput<N>` | the declared `input` |
| `SukuToolOutput<N>` | the declared `result` |

```tsx
const { call, structured } = useMcpTool("get_projects");
//                                       ^ autocompleted, and checked
structured?.projects.map(…);   // typed
call({ status: "active" });    // checked
call({ staus: "active" });     // caught
```

`useToolInvocation().result` stays `CallToolResult`, because that is
what the host actually sent. Narrow it yourself:

```tsx
const result = useToolResult();
const data = result?.structuredContent as SukuToolOutput<"get_projects"> | undefined;
```

## Patterns

### One UI serving several tools

```tsx
function Dashboard() {
  const invocation = useToolInvocation();
  if (!invocation) return <Skeleton />;

  switch (invocation.toolName) {
    case "get_projects":  return <Projects  result={invocation.result} />;
    case "get_analytics": return <Analytics result={invocation.result} />;
    default:              return <Unknown name={invocation.toolName} />;
  }
}
```

Keep the `default`. A tool added on the server and not here should say
so, not render blank — and it is also where you land when the host sent
no `toolInfo`, which leaves `toolName` undefined. If one view serves one
tool, do not switch at all: read `invocation.result` and let the name be
whatever the host chose to tell you.

### Every state, every time

```tsx
function Projects() {
  const { status } = useSuku();
  const invocation = useToolInvocation();

  if (status === "error") return <HostUnreachable />;
  if (!invocation?.result) return <Skeleton />;
  if (invocation.cancelled) return <Cancelled reason={invocation.cancelled.reason} />;
  if (invocation.result.isError) return <ToolFailed blocks={invocation.result.content} />;

  const projects = invocation.result.structuredContent?.projects ?? [];
  if (projects.length === 0) return <Empty />;

  return <List projects={projects} />;
}
```

Loading, empty, cancelled, failed, loaded. The `dashboard` template has
a fixture scenario for each, so you can see all five without a server.

### Refresh without re-fetching on mount

```tsx
function Projects() {
  const initial = useToolResult();
  const { call, data, loading } = useMcpTool("get_projects");

  // The invocation's result until the user asks for a newer one.
  const result = data ?? initial;

  return (
    <>
      <button onClick={() => call({})} disabled={loading}>Refresh</button>
      <List result={result} />
    </>
  );
}
```

## Mistakes this API makes easy to avoid

| Mistake | What happens | Instead |
| --- | --- | --- |
| Calling the opening tool on mount | A redundant round trip; a flash of stale data | `useToolInvocation()` |
| Rendering before `result` exists | A blank frame, or a crash on `undefined` | Handle `null` first |
| Ignoring `isError` | A tool failure renders as empty success | Check it |
| Assuming a capability | Works in one host, blank in another | `useHasHostCapability()` |
| Skipping `useAutoResize()` | The host guesses your height | Call it in the root view |
| Skipping `useHostStyles()` | `dark:` never fires; host colours ignored | Call it in the root view |
| A tool map that is not picked up | Everything is `unknown`, silently | `AssertToolsTyped` |
| Returning only `structuredContent` | Text-only hosts show nothing | Always include a text block |
