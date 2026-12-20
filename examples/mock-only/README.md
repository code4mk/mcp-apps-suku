# Mock-only example

A project with **no server package at all**. Four tools, four entries,
every scenario, and the inspector.

```text
list_messages    → apps/inbox/
search_messages  → apps/search/
draft_message    → apps/compose/
get_settings     → apps/settings/
```

This is the reference for fixture style. If you are writing fixtures for
your own project, read `src/mocks/index.ts`.

## Run it

```bash
pnpm install
pnpm --filter @code4mk-dev/suku-example-mock-only dev
```

Then open any entry and use the inspector in the corner: switch
scenarios, edit the host context, slow calls down, force the next one to
fail.

```bash
# What the fixtures cover, and what they miss.
pnpm --filter @code4mk-dev/suku-example-mock-only check

# A static, shareable preview. Not a deployable app — see below.
pnpm --filter @code4mk-dev/suku-example-mock-only build
```

## Scenarios

| Scenario | What it is for |
| --- | --- |
| *(default)* | A normal inbox |
| `empty` | Every list empty — the state easiest to forget to design |
| `large` | 60 rows, for scrolling and truncation |
| `loading` | Calls never resolve, so the loading state stays on screen |
| `slow` | 2.5s calls, for transitions and disabled states |
| `failing` | Every call returns a tool error |
| `dark` | Host theme is dark |
| `no-viewstate` | A host with no view-state capability; settings must degrade |
| `standalone` | No invocation at all, as a host rendering the UI early would do |

Append `?scenario=<name>` to any dev URL, or switch in the inspector
without reloading.

## `enabled: true`, not `"dev"`

Most projects use `mock: { enabled: "dev" }` so a production build uses
the real bridge. This one has no real transport to fall back to, so
mocking stays on in a build too.

That build is a **shareable static preview, not a deployable app**. Suku
flags the manifest `"mock": true`, prints a warning, and refuses
`--validate`:

```text
A mock build cannot pass production validation: it runs on fixtures and
contains no real transport.
```

## Adding a server later

Nothing in `src/` changes. The entries import `createRuntime` from
`virtual:suku/runtime` and never name a transport, so adding a server
means adding one, declaring the tools, and setting `enabled: "dev"`.
That is the whole point of the seam.

## Fixtures are committed source

Everything in `src/mocks/data.ts` is invented. Never put real
credentials, tokens, customer data or production records in fixtures.
See `docs/security-review.md`.
