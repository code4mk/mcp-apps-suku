# @code4mk-dev/mcp-suku-vite

Build system, dev server and CLI for
[Suku](https://github.com/code4mk/mcp-apps-suku).

```bash
pnpm add -D @code4mk-dev/mcp-suku-vite
```

## Configure

```ts
// suku.config.ts
import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import react from "@vitejs/plugin-react";

export default defineSukuConfig({
  name: "my-app",
  mock: { enabled: "dev" },
  vite: { plugins: [react()] },
});
```

`name` is the only required field. Entries are discovered under
`src/tools`, one directory per tool; fixtures are discovered at
`src/mocks/index.ts` and `src/tools/<entry>/mocks.ts`.

## The CLI

```bash
suku dev                   # mock on unless .env or config says otherwise
suku dev --no-mock         # force the real bridge
suku dev --scenario empty  # start in a scenario
suku build --validate      # build, then validate the output
suku preview               # serve the build as a host would see it
suku entries               # entries, URIs, fixture coverage
suku mock check            # fixtures with no caller, calls with no fixture
suku mock status           # resolved settings, and where each value came from
```

## Output

One directory per tool, with its own assets and no shared chunks:

```text
dist/
├── suku-manifest.json
└── apps/
    ├── projects/
    │   ├── index.html
    │   └── assets/
    └── analytics/
        ├── index.html
        └── assets/
```

A tool's directory can be copied out and served alone. That is the point
of not sharing chunks: a tool is a separately registered resource with
its own lifecycle.

## The transport seam

```ts
import { createRuntime, isMock } from "virtual:suku/runtime";
```

The plugin generates this module from the resolved settings. The
production branch imports only the real bridge and never mentions the
mock package. Add this to your `tsconfig.json`:

```json
{ "compilerOptions": { "types": ["@code4mk-dev/mcp-suku-vite/client"] } }
```

## Environment

Only `SUKU_PUBLIC_*` variables reach client code. The settings keys
(`SUKU_MOCK`, `SUKU_SCENARIO`, …) are read by the tooling and injected
as resolved literals — they are not passed through as environment. A
`SUKU_API_KEY` in your `.env` stays out of the bundle.

## Licence

MIT © code4mk
