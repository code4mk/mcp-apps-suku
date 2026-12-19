# multi-tool example

A complete MCP App: four tools, four independently built UIs, and two
reference servers that serve the same build output.

```text
src/tools/{projects,analytics,tickets,customers}/   one UI per tool
src/mocks/index.ts                                  fixtures for development
server/                                             TypeScript MCP server
server-python/                                      FastMCP server
```

## Build

```bash
pnpm build              # four self-contained directories under dist/
pnpm build -- --validate   # and check the output
```

Each tool gets its own directory with its own hashed assets. Deleting
every other directory leaves a tool working — that independence is the
point, and it costs duplicated bytes for the shared components.

## Run a server

```bash
pnpm server          # TypeScript, over stdio
pnpm server:python   # FastMCP, over stdio
```

Both read `dist/suku-manifest.json` and nothing else: the manifest says
which entries exist, where their documents are, and which assets each
one needs. Neither scans directories or parses HTML to find out.

The Python server needs its virtual environment:

```bash
cd server-python
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python fastmcp pytest
```

## What to look at

**`src/types.ts`** declares the project's tools. That one declaration
makes fixtures and `callTool` type-safe: a fixture whose shape drifts
from the declared result is a compile error, not a surprise the first
time the UI meets the real server.

**`src/shared/mount.tsx`** imports `virtual:suku/runtime`. Nothing in
the application names a transport, so `SUKU_MOCK=false` is a
configuration change rather than a code change, and the mock layer
cannot reach a production bundle even as dead code.

**`src/tools/projects/view.tsx`** renders the result the invoking tool
already produced, via `useToolInvocation()`. It makes no call on mount:
the host delivered that data when it opened the UI, and asking for it
again is a wasted round trip and a visible flash of empty state.
`src/tools/analytics/view.tsx` shows the other half — `useMcpTool` for
a genuine follow-up call.

**`server/tools.ts`** returns `structuredContent` *and* a text block
from every tool. The text is not a formality: a client that cannot
render the UI shows it, and the model reads it to decide what to do
next. `get_analytics` is marked `visibility: ["app"]` because the UI
refreshes it and the model has no reason to call it.

## Tests

```bash
pnpm vitest run examples                 # servers and parity, from the repo root
cd server-python && .venv/bin/python -m pytest   # the Python helper
```

`tests/parity.test.tsx` renders the same component twice — once from
fixtures, once from what the server actually returned — and compares the
DOM. Unit parity between the mock and bridge transports is covered in
the mock package; what this adds is catching **fixture drift**, where
the fixtures quietly stop matching the server. It includes a test that
drift would in fact fail the comparison, so the check cannot pass
vacuously.
