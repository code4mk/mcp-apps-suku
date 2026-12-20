# Using Suku

How to build an MCP App with Suku, from an empty directory to a server
that a host can load.

The [specification](suku-spec.md) says what the framework guarantees.
This page says what you type.

---

## Contents

- [What you are building](#what-you-are-building)
- [Requirements](#requirements)
- [Quick start: create a project](#quick-start-create-a-project)
- [A new project, step by step](#a-new-project-step-by-step)
- [The invocation model](#the-invocation-model)
- [Hooks](#hooks)
- [Fixtures](#fixtures)
- [Scenarios](#scenarios)
- [The inspector](#the-inspector)
- [The CLI](#the-cli)
- [Building](#building)
- [Serving your app](#serving-your-app)
- [Several tools](#several-tools)
- [Testing your UI](#testing-your-ui)
- [Configuration reference](#configuration-reference)
- [Environment variables](#environment-variables)
- [Styling with Tailwind](#styling-with-tailwind)
- [Troubleshooting](#troubleshooting)
- [Where to go next](#where-to-go-next)

---

## What you are building

An **MCP App** is a tool whose result the host renders as a user
interface instead of plain text.

Three pieces have to line up:

1. **A tool** your MCP server registers, as usual.
2. **A UI resource** — an HTML document, registered under a `ui://` URI.
3. **A link between them**, in the tool's `_meta`, saying "render this
   tool's result with that resource".

Suku builds the second and generates the third. You write React.

The part that surprises people: **the host has already called the tool
before your UI renders.** The UI opens *because* a tool call happened,
and its result arrives with the UI. Reading that result is the normal
case; calling a tool from the UI is for refreshes and user actions.

---

## Requirements

- Node 20.19 or newer
- pnpm 10+ (npm and yarn work; the examples use pnpm)
- A React 18 or 19 project


---

## Quick start: create a project

```bash
npm install -g @code4mk-dev/suku-cli

suku create
```

`suku create` asks where the project should go and which template to
use, then:

```bash
cd my-app
pnpm install
pnpm dev
```

That is a complete MCP App — a tool, a UI, fixtures and a server — and
`pnpm dev` runs it with no MCP server and no host.

### Choosing a template

```bash
npx suku create --list
npx suku create my-app --template dashboard
npx suku create my-app --name @acme/weather   # package name, if it differs
npx suku create existing-dir --force          # write into a non-empty directory
```

| Template | What you get |
| --- | --- |
| `basic` | One tool, one UI, a TypeScript MCP server. The default. |
| `mock-only` | Four UIs, no server at all. Frontend work on day one. |
| `multi-tool` | Four tools, four independent UIs. |
| `shared-ui` | Three tools sharing one UI resource. |
| `dashboard` | Metrics, tables, filters, and every loading and error state. |

Each template is **generated from the example of the same name**, so
what you scaffold is the code the test suite runs on, not a copy of it
that drifted. CI fails if the two stop matching.

`suku create` deliberately does not install dependencies or initialise
git: which package manager, which registry, and whether this directory
is its own repository are your decisions, not the tool's.

### Why the CLI is a separate package

`@code4mk-dev/suku-cli` implements `create` and nothing else. Every
other command is handed to the `@code4mk-dev/mcp-suku-vite` installed in
your project, so the CLI version never decides how a project builds —
upgrade the CLI and a project that pinned a build version still builds
the same way.

The global install exists so `create` can run before a project does.
After that it is optional: these do the same thing.

```bash
suku dev        # global CLI, delegating to your project
pnpm dev        # your project's own script
npx suku dev    # your project's own copy
```

## A new project, step by step

### 1. Install

```bash
pnpm add @code4mk-dev/mcp-suku-react @code4mk-dev/mcp-suku-core react react-dom
pnpm add -D @code4mk-dev/mcp-suku-vite @code4mk-dev/mcp-suku-mock @vitejs/plugin-react typescript
```

`@code4mk-dev/mcp-suku-mock` is a **dev dependency**. A production build
never imports it, and a test asserts the built output does not mention
it.

### 2. Configure

```ts
// suku.config.ts
import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import react from "@vitejs/plugin-react";

export default defineSukuConfig({
  name: "my-app",
  vite: { plugins: [react()] },
});
```

`name` is the only required field. Everything else has a default:
entries are discovered under `src/tools`, fixtures at `src/mocks`, and
mocking is on in development only.

### 3. Tell TypeScript about the virtual module

```json
// tsconfig.json
{
  "compilerOptions": {
    "types": ["@code4mk-dev/mcp-suku-vite/client"]
  }
}
```

Without this, `virtual:suku/runtime` is an unresolved import.

### 4. Create a tool directory

One directory per tool, under `src/tools`. The directory name becomes
the entry id and the resource URI.

```text
src/
  tools/
    greeting/
      index.tsx      # the entry point
      view.tsx       # your UI
  mocks/
    index.ts         # fixtures
  types.ts           # the tool contract
```

### 5. The entry point

```tsx
// src/tools/greeting/index.tsx
import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createRuntime } from "virtual:suku/runtime";

import "../../types.js";
import { GreetingView } from "./view.jsx";

const container = document.getElementById("root");
if (!container) throw new Error("No #root element in the document.");

createRoot(container).render(
  <StrictMode>
    <SukuProvider createRuntime={createRuntime}>
      <GreetingView />
    </SukuProvider>
  </StrictMode>,
);
```

`virtual:suku/runtime` is the seam. This file never names a transport,
so the same code runs on fixtures in development and on the real host
bridge in a build. **You never import the mock package yourself.**

### 6. The view

```tsx
// src/tools/greeting/view.tsx
import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";

export function GreetingView() {
  const invocation = useToolInvocation();

  // No invocation: the UI was opened outside a tool call. Rare, but a
  // host may do it, so it needs a sensible state rather than a crash.
  if (!invocation) return <p>Open this from the greet tool.</p>;

  const greeting = invocation.result?.structuredContent;
  if (!greeting) return <p>Waiting…</p>;

  return <p>{greeting.message}</p>;
}
```

### 7. Declare the tool contract

This is what makes everything else typed — the invocation, tool calls,
and every fixture.

```ts
// src/types.ts
import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export interface Greeting {
  readonly message: string;
  readonly formal: boolean;
}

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
```

**Keep the `AssertToolsTyped` lines.** The keys are `input` and
`result`; a misspelling is not an error on its own — the entry simply
fails to match, every result silently becomes `unknown`, and the type
safety you think you have is gone. This happened in Suku's own flagship
example and went unnoticed until a deliberate audit. The assertion turns
it into a compile error.

### 8. Fixtures

```ts
// src/mocks/index.ts
import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

export default defineMocks({
  // The tool call that opened the UI, as a host would deliver it.
  invocation: { toolName: "greet", input: { name: "Ada" } },

  tools: {
    greet: { structuredContent: { message: "Hello, Ada.", formal: false } },
  },
});
```

Shapes are checked against your `SukuToolMap`, so a fixture that drifts
from the declared result is a compile error.

### 9. Run it

```bash
npx suku dev
```

No MCP server. No host. The UI renders from the fixtures, and the
inspector lets you switch scenarios, edit host context and replay calls.

---

## The invocation model

The single most important thing to understand.

When a host opens your UI, it has **already run the tool**. The
arguments and the result arrive with the UI:

```tsx
const invocation = useToolInvocation();

invocation.toolName;              // which tool opened this UI
invocation.input;                 // the arguments it was called with
invocation.result;                // what the tool returned
invocation.cancelled;             // set if the host cancelled the call
```

So the common mistake is calling the tool again on mount:

```tsx
// Wrong: a redundant round trip. The data is already here.
useEffect(() => { void call({ name: "Ada" }); }, []);
```

Call a tool when the **user** does something — a refresh button, a
filter, a form — not to fetch what you were already given.

Suku buffers these events for you. The MCP SDK delivers `toolinput`,
`toolresult` and `toolcancelled` as one-shot events that fire during the
handshake, before React has mounted anything. Suku registers listeners
at construction and keeps the values, so a component that mounts later
still sees them. Without that buffer the first render of a cold UI would
see nothing.

---

## Hooks

Full signatures, types and patterns are in the
[`mcp-suku-react` reference](mcp-suku-react.md). The short version:

| Hook | Returns |
| --- | --- |
| `useToolInvocation()` | The whole invocation that opened this UI, or `null` |
| `useToolInput()` | Just the arguments the tool was called with |
| `useToolResult()` | Just the result |
| `useMcpTool(name)` | `{ call, data, structured, loading, error, reset }` |
| `useHostContext()` | Theme, locale, display mode, `toolInfo` |
| `useHostCapabilities()` | What this host supports |
| `useHasHostCapability(name)` | One capability, as a boolean |
| `useSuku()` | `{ runtime, status, error }` |

`useAutoResize`, `useDocumentTheme`, `useHostFonts`,
`useHostStyleVariables` and `useViewState` are re-exported straight from
`@modelcontextprotocol/ext-apps/react`. The official package already
solves host styling and resizing; Suku adds the invocation buffer and
the swappable runtime, not parallel versions of what exists.

### Reading the invocation, not re-calling

```tsx
const invocation = useToolInvocation();
if (!invocation?.result) return <Skeleton />;
return <List items={invocation.result.structuredContent?.items ?? []} />;
```

The host already ran the tool before opening your UI. Use `useMcpTool`
for what the **user** asks for afterwards — a refresh, a filter, a save
— not to populate the first render.

### Capabilities

```tsx
const canSetState = useHasHostCapability("viewState");
```

**Treat every capability as absent until proven otherwise.** Hosts
differ, and the mock defaults to a minimal capability set on purpose, so
degradation paths show up during development rather than in a host you
cannot debug.

### Status

```tsx
const { status, error, runtime } = useSuku();
```

`status` is one of `"uninitialized"`, `"initializing"`, `"connecting"`,
`"ready"`, `"error"`, `"disposing"`, `"disposed"`. Branch on `"ready"`
and `"error"`; treat everything else as not-yet.

---

## Fixtures

A fixture can be a static object, a function of the arguments, or async.

```ts
export default defineMocks({
  invocation: { toolName: "search", input: { query: "ada" } },

  tools: {
    // Static.
    get_profile: { structuredContent: { name: "Ada" } },

    // A function of the arguments, so results vary with the call.
    search: ({ query }) => ({
      structuredContent: { results: ALL.filter((r) => r.name.includes(query)) },
    }),

    // Async, if you want to model a slow dependency.
    report: async () => ({ structuredContent: await buildReport() }),

    // An error, producing the same error type a real failure would.
    flaky: { isError: true, content: [{ type: "text", text: "Unavailable." }] },
  },
});
```

### Where fixtures live

Discovered automatically, in this order:

1. `src/mocks/index.ts` — shared by every entry
2. `src/mocks/<entry>.ts` — for one entry
3. `src/tools/<entry>/mocks.ts` — next to the tool

Entry-scoped fixtures merge over shared ones, per tool name. Setting
`mock.fixtures` in the config disables discovery entirely and uses
exactly what you name.

### Fixtures are committed source

**Never put real credentials, tokens, customer data or production
records in one.** Nothing can enforce this. It is repeated in the spec,
in `defineMocks`'s own documentation and here, because it is the kind of
thing that happens on a Friday afternoon.

---

## Scenarios

A scenario is a named set of overrides — the states that are otherwise
tedious to reach.

```ts
export default defineMocks({
  tools: { get_projects: { structuredContent: { projects: REAL } } },

  scenarios: {
    empty:   { tools: { get_projects: { structuredContent: { projects: [] } } } },
    loading: { tools: { "*": { latency: "never" } } },
    slow:    { tools: { "*": { latency: [800, 2500] } } },
    failing: { tools: { "*": { isError: true, content: [{ type: "text", text: "Down." }] } } },
    dark:    { host: { theme: "dark" } },
    minimal: { host: { capabilities: {} } },
  },
});
```

`"*"` is a wildcard applied under any tool-specific entry.

Pick one at startup or switch at runtime:

```bash
suku dev --scenario empty
SUKU_SCENARIO=failing suku dev
```

Precedence, highest first: **URL → CLI flag → environment → config →
default.**

`latency: "never"` is the one to remember. It holds the loading state
open indefinitely, which is the only comfortable way to style a spinner.

---

## The inspector

In development, a panel sits beside your UI:

- switch scenarios without restarting
- see every tool call with its arguments, result and duration
- replay any call
- edit host context — theme, locale, display mode, capabilities
- drag a latency slider
- arm "fail the next call" to exercise an error path on demand

It renders into a shadow root outside your app's root, so it cannot
inherit or leak styles, and it never takes focus.

It is development-only. A production build has no inspector and no way
to reach one.

---

## The CLI

```bash
suku create my-app         # scaffold a project (from the global CLI)
suku create --list         # list the templates
suku dev                   # dev server, one preview route per tool
suku dev --no-mock         # force the real bridge
suku dev --scenario empty  # start in a scenario
suku build                 # one directory per tool
suku build --validate      # build, then validate the output
suku preview               # serve the build as a host would see it
suku entries               # entries, URIs, fixture coverage
suku mock check            # fixtures with no caller, calls with no fixture
suku mock status           # resolved settings, and where each value came from
```

`suku mock status` is the one to reach for when mocking is not doing
what you expect: it prints each resolved value **and its source**, so
"why is this still mocked" has a one-command answer.

`suku mock check` is advisory. It finds call sites by matching text, so
a dynamically computed tool name is invisible to it.

---

## Building

```bash
suku build --validate
```

```text
dist/
  suku-manifest.json
  apps/
    greeting/
      index.html
      assets/
```

One directory per tool, with its own runtime and assets and **no shared
chunks**. A tool's directory can be copied out and served alone — which
is the point, because each tool is a separately registered resource with
its own lifecycle.

That costs duplication: about 137 KB gzipped per entry, most of it
React. The number that matters is per entry, not the sum, because a host
loads one resource at a time.

To build against the real bridge:

```bash
SUKU_MOCK=false suku build
```

---

## Serving your app

```ts
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { loadManifest, toolMeta } from "@code4mk-dev/mcp-suku-server";
import { registerSukuResources } from "@code4mk-dev/mcp-suku-server/mcp";
import { z } from "zod";

const loaded = loadManifest("./dist");
const server = new McpServer({ name: loaded.manifest.app, version: "1.0.0" });

// Resources first: a tool pointing at a resource that was never
// registered fails inside the host, where it is hardest to diagnose.
registerSukuResources(server, loaded);

registerAppTool(
  server,
  "greet",
  {
    title: "Greet someone",
    inputSchema: z.object({ name: z.string(), formal: z.boolean().optional() }),
    // Associates this tool with the UI the build produced.
    _meta: toolMeta(loaded, "greeting", { visibility: ["model", "app"] }),
  },
  ({ name, formal = false }) => {
    const message = formal ? `Good afternoon, ${name}.` : `Hello, ${name}.`;
    return {
      // The fallback for a host that cannot render the UI, and what the
      // model reads. Not a formality — always return it.
      content: [{ type: "text", text: message }],
      structuredContent: { message, formal },
    };
  },
);
```

### Always return a text block

A host that cannot render your UI shows the text. The model reads the
text. A tool that returns only `structuredContent` is invisible to both.

---

## Several tools

### One UI each

Add another directory under `src/tools`. That is the whole step —
discovery finds it, the build gives it its own output directory and
resource URI.

### Several tools, one UI

List the entry explicitly and dispatch on the tool name:

```ts
// suku.config.ts
export default defineSukuConfig({
  name: "pm-app",
  entries: { "project-management": "src/app/index.tsx" },
  vite: { plugins: [react()] },
});
```

```tsx
export function App() {
  const invocation = useToolInvocation();

  switch (invocation?.toolName) {
    case "list_projects": return <Projects />;
    case "list_tasks":    return <Tasks />;
    case "list_people":   return <People />;
    default:              return <p>Unknown tool.</p>;
  }
}
```

Then point every tool's `_meta` at the same entry. See
[`examples/shared-ui`](../examples/shared-ui), which asserts the mapping
over a real stdio connection.

---

## Testing your UI

Render components against fixtures, with no server and no browser:

```tsx
import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";
import { render, screen } from "@testing-library/react";

it("shows the empty state", async () => {
  render(
    <MockSukuProvider mocks={mocks} scenario="empty" latency={0}>
      <ProjectsView />
    </MockSukuProvider>,
  );

  expect(await screen.findByText(/no projects/i)).toBeInTheDocument();
});
```

Because the mock and the bridge satisfy the same interface and run the
same result validation, a component that passes here behaves the same
against a real server. Suku's own suite asserts that by rendering one
component against both and comparing the DOM.

---

## Configuration reference

```ts
defineSukuConfig({
  name: "my-app",                      // required

  entries: { id: "src/path.tsx" },     // explicit entries; disables discovery
  entriesDir: "src/tools",             // where discovery looks
  resourceUriPrefix: "ui://my-app/",   // resource URI prefix

  build: {
    outDir: "dist",
    format: "directory",               // or "single-file"
    assetBaseUrl: "https://cdn…",      // Strategy A; see below
    integrity: true,                   // SRI, on by default with assetBaseUrl
    sourcemap: false,
  },

  mock: {
    enabled: "dev",                    // "dev" | true | false
    fixtures: "src/mocks/index.ts",    // disables discovery
    scenario: "empty",
    latency: 300,                      // number | [min, max] | "never"
    errorRate: 0,
    strict: true,                      // reject tools with no fixture
    inspector: true,
  },

  vite: { plugins: [react()] },        // merged into every per-entry build
});
```

### Two serving strategies

**Serve-time inlining (default).** The server reads the entry's HTML and
assets and emits one self-contained document. Nothing is fetched, so it
works in a host that renders through `srcdoc` or a blob URL, where a
relative path has no base to resolve against.

**Assets over HTTP** (`build.assetBaseUrl`). The build writes absolute
URLs and Subresource Integrity hashes, and the resource CSP names the
origin. Three separate controls must all be satisfied: the resource CSP,
CORS headers from the asset origin, and the host's own policy. The third
cannot be tested without a host, and some hosts refuse remote origins
outright — so treat this as supported but unproven until you have tried
it against your target host.

---

## Environment variables

| Variable | Effect |
| --- | --- |
| `SUKU_MOCK` | `false` switches to the real bridge |
| `SUKU_SCENARIO` | Start in a named scenario |
| `SUKU_MOCK_LATENCY` | Number, `min-max`, or `never` |
| `SUKU_MOCK_ERROR_RATE` | `0`–`1`, random failures |
| `SUKU_MOCK_STRICT` | `false` warns instead of rejecting unfixtured tools |
| `SUKU_MOCK_INSPECTOR` | `false` hides the inspector |
| `SUKU_PUBLIC_*` | **The only prefix that reaches client code** |

That last row matters. The settings keys above are read by the tooling
and injected as resolved literals; they are not passed through as
environment. Only `SUKU_PUBLIC_*` variables are exposed to your bundle,
so a `SUKU_API_KEY` in your `.env` stays out of a built artifact that
anyone who can read the resource can read.

---

## Styling with Tailwind

Every template arrives with Tailwind CSS v4 set up. One stylesheet,
imported by the entry, carries the whole configuration — v4 has no
`tailwind.config.js`.

```css
@import "tailwindcss";
@source "./";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@theme {
  --color-surface: var(--color-background-primary, #ffffff);
  --color-ink: var(--color-text-primary, #1a1a1e);
  /* … */
}
```

Three parts of that are specific to MCP Apps, and each exists for a
reason worth knowing.

### `@source` is not optional

Suku builds each entry with Vite's root set to a staging directory under
`node_modules/.suku`, which is what lets every tool build in isolation.
Tailwind's automatic source detection starts from that root and
deliberately skips `node_modules` — so without `@source` it scans
nothing.

The failure is quiet. The build succeeds, the stylesheet is written, and
it contains no utilities: your UI renders completely unstyled with no
error anywhere. If that happens to you, this line is the first thing to
check.

### `dark:` follows the host, not the OS

Tailwind's stock `dark:` variant watches `prefers-color-scheme`, which
is the operating system's setting. An MCP App runs inside a host that
has its own theme and announces it on the document element. The two
disagree often enough to matter — a host set to dark while the OS is
light would render your UI in light mode inside a dark panel.

The `@custom-variant` line rebinds `dark:` to `[data-theme="dark"]`,
which the shared `useHostTheme()` hook sets from `useHostContext()`.

### Theme colours defer to the host

Each colour reads a host style variable first and falls back to a value
of its own:

```css
--color-surface: var(--color-background-primary, #ffffff);
--color-ink:     var(--color-text-primary, #1a1a1e);
--color-muted:   var(--color-text-secondary, #6a6a73);
--color-line:    var(--color-border-primary, #e4e4e8);
```

Those names are fixed by the MCP Apps spec — `--color-background-*`,
`--color-text-*`, `--color-border-*`, `--font-*`, `--border-radius-*`
and `--shadow-*`. Inventing one does not fail: the variable is simply
never set, the fallback is used, and the host's palette is quietly
ignored. A test checks every variable the templates read against the
SDK's own declaration for exactly that reason.

They only arrive if something applies them, which is what
`useHostStyles()` does — see below. Use the semantic names in your
markup — `bg-surface`, `text-ink`, `text-muted`, `border-line` — rather
than `bg-white`, and a UI works whether the host sends a palette or not.

### `useHostStyles()` is what connects it

```tsx
import { useHostStyles } from "@code4mk-dev/mcp-suku-react";

function View() {
  useHostStyles();   // once, at the root of the entry
  // …
}
```

It reads the host context and does three things: sets `data-theme` from
the host's theme, sets `color-scheme` to match so the browser themes
scrollbars and `light-dark()` resolves correctly, and applies every
variable in `hostContext.styles.variables` to the document element.

Without it, none of the above happens: `dark:` never activates and no
host colour is applied. Every template calls it in its root view.

It reads the host context rather than the SDK's `App`, so it works on
**both transports** — a fixture can supply `theme` and `styles`, which
means you can see and test host theming with no host running:

```ts
export default defineMocks({
  host: { theme: "dark" },
  // …
});
```

### Class names must appear whole in the source

Tailwind generates a class only when it finds the complete name while
scanning. A name assembled at runtime produces no styles:

```tsx
<span className={`badge-${severity}`} />        // generates nothing
```

Look them up instead, which is what the `dashboard` template does:

```tsx
const tone = { high: "text-down", medium: "text-[#b07d2b]", low: "text-muted" }[severity];
```

### Removing it

Tailwind is a template default, not part of Suku. Delete the
`@tailwindcss/vite` plugin from `suku.config.ts`, drop the two
dependencies, and write whatever CSS you like. Nothing in the framework
refers to it.

## Troubleshooting

**`No suku.config.ts in <dir>`** — run the CLI from the project root, or
create the config.

**`virtual:suku/runtime` has no types** — add
`"types": ["@code4mk-dev/mcp-suku-vite/client"]` to your tsconfig.

**`No fixture for tool "x"`** — strict mode is on and nothing matches
that name. Add a fixture, or set `mock.strict` to `false` to get an
empty result and a warning.

**Every result is `unknown`** — your `SukuToolMap` entry is not
matching. The keys are `input` and `result`. Add `AssertToolsTyped` and
the compiler will tell you.

**The UI renders but shows no data** — check whether you are reading
`useToolInvocation()` or calling the tool on mount. The host already
called it; the result is on the invocation.

**`suku: not found`** — the package has not been built. In this
repository, run `pnpm build` at the root.

**A multi-file build will not open from `file://`** — a browser refuses
module scripts from a `file://` origin. Serve it over HTTP (`suku
preview`) or use serve-time inlining.

**Capability missing in a real host that worked in the mock** — the mock
defaults to a minimal capability set, but a specific host may still
differ. Simulate it with a scenario: `{ host: { capabilities: {} } }`.

---

### Everything renders unstyled

Tailwind scanned no files. The stylesheet needs an `@source` pointing at
your components — see [Styling with Tailwind](#styling-with-tailwind).
The build does not fail, so nothing else will tell you.

---

## Where to go next

- [`mcp-suku-react` reference](mcp-suku-react.md) — every hook, the types, and the
  patterns that use them
- [Technical specification](suku-spec.md) — the contract, in detail
- [Known limitations](limitations.md) — **worth reading before you build
  on this**, particularly that none of it has yet run inside a shipping
  MCP host
- [Security review](security-review.md) — the eighteen requirements,
  audited, with the two findings that came out of it
- [Developer guide](development.md) — only if you are working on Suku
  itself
