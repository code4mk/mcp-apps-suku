# Suku

A React and TypeScript framework for building
[MCP Apps](https://github.com/modelcontextprotocol/ext-apps).

Write React components; get independently packaged UI resources that any
MCP server can register.

> **Status: early.** Published at 1.0.0 under the `@code4mk-dev` scope.
> The version means "first complete release", not "proven in
> production" — this has not yet run inside a shipping MCP host. Read
> [the limitations](docs/limitations.md) before building on it.

## Install

```bash
npm install -g @code4mk-dev/suku-cli
```

## Create an app

```bash
suku create
```

It asks where to put it and which template to use:

```text
?  Where should it go? (my-suku-app) my-app

?  Which template?
   ↑↓ to move, number to jump, enter to choose
❯  basic       One tool, one UI, and a TypeScript MCP server.
   mock-only   Four UIs, no server. For frontend work on day one.
   multi-tool  Four tools, four independent UIs, one TypeScript server.
   shared-ui   Three tools sharing one UI resource.
   dashboard   Metrics, tables, filters, and every loading and error state.
```

Then:

```bash
cd my-app
pnpm install
pnpm dev
```

Answer with flags instead and it asks nothing — scripts never block:

```bash
suku create my-app --template dashboard
```

`pnpm dev` renders your UI with **no MCP server and no MCP host** — a
mock transport feeds it typed fixtures, with an inspector for switching
between them. Moving to a real host changes no component code.

The five templates, also listed by `suku create --list`:

| Template | What you get |
| --- | --- |
| `basic` | One tool, one UI, a server. The default. |
| `mock-only` | UIs and fixtures, no server. |
| `multi-tool` | Four tools, four independent UIs. |
| `shared-ui` | Three tools sharing one UI. |
| `dashboard` | Metrics, tables, filters, every loading and error state. |

Every template ships with **Tailwind CSS v4** configured, and calls
`useHostStyles()` — so the UI follows the host's light/dark theme rather
than the operating system's, and picks up the host's own colours and
fonts where it sends them.

## What an app looks like

```tsx
// src/tools/greeting/view.tsx
export function GreetingView() {
  const invocation = useToolInvocation();
  const greeting = invocation?.result?.structuredContent;

  if (!greeting) return <p>Waiting…</p>;
  return <p>{greeting.message}</p>;
}
```

```ts
// src/mocks/index.ts — what you develop against
export default defineMocks({
  invocation: { toolName: "greet", input: { name: "Ada" } },
  tools: { greet: { structuredContent: { message: "Hello, Ada." } } },
});
```

The UI reads the result of the tool call that **opened** it. By the time
a UI renders the host has already run the tool, so calling it again on
mount is a redundant round trip — and the most common mistake.

## Why it is built this way

- **One UI per tool, built alone.** Each tool's UI gets its own
  directory, runtime and assets. A directory can be copied out and
  served on its own.
- **The mock never reaches production.** It lives behind a build-time
  virtual module, so a production bundle cannot contain it — asserted by
  a test that builds with the mock package unresolvable.
- **The manifest is the contract.** A server reads one JSON file to
  learn what exists. Any language that can read JSON can host a build.

## Commands

```bash
suku create          # scaffold an app, asking what it needs
suku dev             # dev server, one route per tool
suku build           # one self-contained directory per tool
suku preview         # serve a build
suku entries         # list tools, URIs and sources
suku mock check      # confirm every tool has a fixture
```

Only `create` lives in the CLI. The rest run the build system installed
in **your** project, so upgrading the CLI never changes how a project
builds.

## Packages

| Package | Purpose |
| --- | --- |
| `@code4mk-dev/suku-cli` | The `suku` command: scaffolding, and a launcher for the rest |
| `@code4mk-dev/mcp-suku-core` | Framework-independent runtime and transport seam |
| `@code4mk-dev/mcp-suku-react` | Provider, context, hooks |
| `@code4mk-dev/mcp-suku-vite` | Build system, config, dev server |
| `@code4mk-dev/mcp-suku-mock` | Mock transport, fixtures, dev inspector (dev only) |
| `@code4mk-dev/mcp-suku-server` | Manifest reading and serve-time asset inlining |

Tailwind is a template default, not a dependency of the framework.
Delete it and nothing in Suku notices.

## Documentation

| Document | What it covers |
| --- | --- |
| [Usage guide](docs/usage.md) | Building an app, start to finish |
| [`mcp-suku-react`](docs/mcp-suku-react.md) | React hooks for MCP Apps: types, and the patterns that use them |
| [Limitations](docs/limitations.md) | What is unproven, and what will bite |
| [Developer guide](docs/development.md) | Working on Suku itself |
| [Specification](docs/suku-spec.md) | The design, and why each decision went that way |
| [Security review](docs/security-review.md) | Threat model and what is enforced |

## Requirements

Node 20.19+. React 19. A package manager — the templates assume pnpm,
but nothing depends on it.

## License

MIT © code4mk
