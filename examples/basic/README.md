# Basic example

One tool, one UI. The smallest complete Suku project, and the reference
for what every project needs and nothing more.

```text
greet  →  apps/greeting/
```

## Run it

```bash
pnpm install

# Develop against fixtures. No server required.
pnpm --filter @code4mk-dev/suku-example-basic dev

# Build, then validate the output.
pnpm --filter @code4mk-dev/suku-example-basic build

# Serve the build as a host would see it.
pnpm --filter @code4mk-dev/suku-example-basic preview

# Run the MCP server over stdio.
pnpm --filter @code4mk-dev/suku-example-basic server
```

`pnpm dev` prints a URL per entry. Append `?scenario=formal`, `?scenario=pending`,
`?scenario=dark` or `?scenario=slow` to any of them.

## What each file is for

| File | Why it exists |
| --- | --- |
| `suku.config.ts` | The only required configuration is `name`. Entries and fixtures are discovered. |
| `src/types.ts` | Declares the tool contract. This is what types fixtures, `useToolInvocation()` and `useMcpTool()`. |
| `src/tools/greeting/index.tsx` | The entry point. Imports `virtual:suku/runtime`, so it names no transport. |
| `src/tools/greeting/view.tsx` | The UI. Reads the invocation rather than calling the tool again. |
| `src/mocks/index.ts` | Fixtures and scenarios for development. |
| `server/index.ts` | A real MCP server over the build output. |

## Three things worth copying

**The UI reads the invocation, not a call it makes.** By the time a UI is
rendered, the host has already run the tool. `useToolInvocation()` gives
you that result. Calling the tool again on mount is a second, redundant
round trip — and it is the most common mistake.

**The tool returns a text block as well as structured content.** The text
is what a host that cannot render the UI shows, and what the model reads
to decide what to do next. A tool returning only `structuredContent` is
invisible to both.

**The entry file names no transport.** `createRuntime` comes from
`virtual:suku/runtime`, which the build resolves to fixtures or to the
real bridge. Switching between them is `SUKU_MOCK`, not a code change.

## Fixtures are committed source

Never put real credentials, tokens, customer data or production records
in `src/mocks/`. See `docs/security-review.md`.
