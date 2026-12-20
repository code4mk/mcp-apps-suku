# Suku

A React and TypeScript framework for building [MCP Apps](https://github.com/modelcontextprotocol/ext-apps).

One project. Multiple independent UIs. One build system. Server-optional development.

> **Status: early.** Published at 1.0.0 under the `@code4mk-dev` scope.
> The version means "first complete release", not "proven in
> production" — this has not yet run inside a shipping MCP host. Read
> [the limitations](docs/limitations.md) before building on it.

## What it does

Write React components; get independently packaged UI resources that any
MCP server can register.

- **Multiple UIs per project.** Each tool's UI builds into its own
  directory with its own runtime and assets. Nothing is shared between
  them, so a tool's directory can be copied out and served alone.
- **Develop without a server.** A mock transport feeds components
  realistic data from typed fixtures, so UI work needs no MCP server and
  no MCP host. Toggle it with one environment variable — no code change.
- **Server-language independent.** Suku produces documents and a
  manifest. Register them from TypeScript, Python, or anything else.

## A whole application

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

```bash
suku dev     # renders, with no server running
suku build   # one directory per tool
```

The UI reads the result of the tool call that **opened** it. By the time
a UI renders, the host has already run the tool — calling it again on
mount is a redundant round trip, and the most common mistake.

## Getting started

**→ [The usage guide](docs/usage.md) is the full walkthrough**, from an
empty directory to a server a host can load. The short version:

### Create a project

```bash
npm install -g @code4mk-dev/suku-cli

suku create my-app
cd my-app
pnpm install
pnpm dev
```

That is a complete MCP App: a tool, a UI, fixtures and a server. `pnpm
dev` needs **no MCP server and no host** — the UI renders from fixtures,
with an inspector for switching scenarios.

Pick a starting point with `--template`:

```bash
suku create --list                      # see them all
suku create my-app --template dashboard
```

| Template | What you get |
| --- | --- |
| `basic` | One tool, one UI, a TypeScript server. The default. |
| `mock-only` | Four UIs, no server at all. |
| `multi-tool` | Four tools, four UIs, TypeScript **and** Python servers. |
| `shared-ui` | Three tools sharing one UI resource. |
| `dashboard` | Metrics, tables, filters, every loading and error state. |

Each template is generated from the example of the same name, so it is
the same code the test suite runs on.

Only `create` lives in the CLI. `dev`, `build` and the rest are handed
to the build system installed **in your project**, so the CLI version
never decides how a project builds — and a global install is optional.

### Add it to a project you already have

```bash
pnpm add @code4mk-dev/mcp-suku-react @code4mk-dev/mcp-suku-core
pnpm add -D @code4mk-dev/mcp-suku-vite @code4mk-dev/mcp-suku-mock
```

Add `@code4mk-dev/mcp-suku-server` if you serve the UI from a TypeScript
MCP server. Then four files:

```ts
// suku.config.ts
export default defineSukuConfig({ name: "my-app", vite: { plugins: [react()] } });
```

```tsx
// src/tools/greeting/index.tsx — the entry. It never names a transport.
createRoot(container).render(
  <SukuProvider createRuntime={createRuntime}>
    <GreetingView />
  </SukuProvider>,
);
```

```ts
// src/types.ts — declare the tool contract once; everything is typed from it
declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    greet: { input: { name: string }; result: { message: string } };
  }
}
```

```ts
// src/mocks/index.ts — what you develop against
export default defineMocks({
  invocation: { toolName: "greet", input: { name: "Ada" } },
  tools: { greet: { structuredContent: { message: "Hello, Ada." } } },
});
```

Then `suku dev`. The [usage guide](docs/usage.md) covers the rest:
hooks, scenarios, serving from TypeScript or Python, and the two asset
strategies.

The npm scope is `@code4mk-dev`; the repository is
[code4mk/mcp-apps-suku](https://github.com/code4mk/mcp-apps-suku).

## Packages

| Package | Purpose |
| --- | --- |
| `@code4mk-dev/suku-cli` | The `suku` command: scaffolding, and a launcher for the rest |
| `@code4mk-dev/mcp-suku-core` | Framework-independent runtime and transport seam |
| `@code4mk-dev/mcp-suku-react` | Provider, context, hooks |
| `@code4mk-dev/mcp-suku-vite` | Build system, config, dev server, `suku` CLI |
| `@code4mk-dev/mcp-suku-mock` | Mock transport, fixtures, dev inspector (dev only) |
| `@code4mk-dev/mcp-suku-server` | Manifest reading and serve-time asset inlining |

## Examples

| Example | What it shows |
| --- | --- |
| [`basic`](examples/basic) | One tool, one UI. The complete lifecycle, start to finish. |
| [`multi-tool`](examples/multi-tool) | Four tools, four entries. TypeScript **and** Python servers. |
| [`shared-ui`](examples/shared-ui) | Three tools, one resource. The acceptance test for `useToolInvocation()`. |
| [`mock-only`](examples/mock-only) | No server at all. The reference for fixture style. |
| [`dashboard`](examples/dashboard) | Metrics, tables, filters, and every loading and error state. |

Every example runs from a clean clone:

```bash
pnpm install
pnpm --filter @code4mk-dev/suku-example-basic dev
```

## The CLI

```bash
suku create my-app         # scaffold a project (from the global CLI)
suku create --list         # list the templates
suku dev                   # dev server; mock on unless .env or config says otherwise
suku dev --no-mock         # force the real bridge
suku dev --scenario empty  # start in a scenario
suku build --validate      # build, then validate the output
suku preview               # serve the build as a host would see it
suku entries               # entries, URIs, fixture coverage
suku mock check            # fixtures with no caller, calls with no fixture
suku mock status           # resolved settings, and where each value came from
```

## How mocking is switched off

It is one variable, and it is a build-time decision:

```bash
SUKU_MOCK=false suku build
```

The generated runtime module has two branches. The production branch
never mentions the mock package, so fixtures cannot reach a bundle even
as dead code — and a test asserts it.

## Development

```bash
pnpm install
pnpm dev             # the basic example; also dev:dashboard, dev:multi, …
pnpm lint
pnpm typecheck
pnpm test            # unit and integration
pnpm build
pnpm verify:exports
pnpm test:browser    # real-browser tests (needs pnpm build first)
```

Requires Node 20.19+ and pnpm 10+. The Python example additionally needs
Python 3.12 and `examples/multi-tool/server-python/requirements.txt`.

## Documentation

- [**Usage guide**](docs/usage.md) — how to build one, start to finish
- [Technical specification](docs/suku-spec.md) — the contract
- [Security review](docs/security-review.md) — the eighteen requirements, audited
- [Known limitations](docs/limitations.md) — what it does not do, and what is unproven
- [Decision records](docs/decisions/) — why things are the way they are
- [Implementation task list](docs/suku-task.md) — progress

## Known limitations

- **Not tested against a real MCP host.** Everything is verified against
  the SDK, a real browser, and a real stdio server — not a shipping
  host. Per-host capability gaps are unknown.
- **Strategy A (assets over HTTP) is unproven in a host.** A host may
  refuse remote origins regardless of a correct resource CSP and origin
  CORS. Serve-time inlining is the default for this reason.
- **Shared components are duplicated into every tool's bundle**, by
  design: 137 KB gzipped per entry, measured on the dashboard example.

[The full list](docs/limitations.md) is worth reading before you build
on this.

## Using it in an app you already have

Suku's React layer does not require its build plugin. `SukuProvider`
takes a `createRuntime` function, so an existing Vite app can use the
hooks with a hand-written `index.html` and no Suku config at all — a
browser test builds exactly that and renders it.

## License

MIT © code4mk
