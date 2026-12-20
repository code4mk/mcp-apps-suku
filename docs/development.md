# Developer guide

For working on Suku itself — the packages, the build system, the
examples. If you are *building an app* with Suku, you want the
[usage guide](usage.md) instead; nothing here is needed for that.

## Contents

- [Getting set up](#getting-set-up)
- [The repository](#the-repository)
- [The packages, and why there are six](#the-packages-and-why-there-are-six)
- [Everyday commands](#everyday-commands)
- [Tests](#tests)
- [Templates are generated](#templates-are-generated)
- [Releasing](#releasing)
- [Conventions](#conventions)
- [Where the design is written down](#where-the-design-is-written-down)

## Getting set up

Node 20.19+ and pnpm 10+.

```bash
git clone https://github.com/code4mk/mcp-apps-suku
cd mcp-apps-suku
pnpm install
pnpm build
```

`pnpm build` matters more than it looks. The `suku` binary runs
`dist/cli.js`, and `dist/` is not committed — so a fresh clone has no
working CLI until the first build. The launcher says so rather than
failing with "command not found".

Then:

```bash
pnpm dev             # the basic example
pnpm dev:dashboard   # also dev:multi, dev:mock-only, dev:shared
```

## The repository

```text
.
├── packages/
│   ├── cli/          the suku command and the create templates
│   ├── vite/         build system, config, dev server
│   └── ui/
│       ├── core/     runtime, transport seam, errors
│       ├── react/    provider, context, hooks
│       └── mock/     mock transport, fixtures, inspector
├── examples/         four apps, each a real project
├── reference/server/ a worked MCP server; not published, see docs/serving.md
├── docs/             this guide, serving, security, decisions
├── scripts/          template generator, export checker
└── tests/browser/    Playwright, against a real build
```

## The packages, and why there are six

The split is not organisational. Each boundary exists to make something
impossible:

- **core** has no React dependency, so the runtime can be used without
  React and the transport seam stays framework-independent.
- **mock** is a separate package so it can be a `devDependency`.
  Anything that can only be a dev dependency cannot be imported by
  accident in production code.
- **cli** is separate so `suku create` can run before a project exists.
  It implements `create` and nothing else: every other command is
  resolved from the project's own `@code4mk-dev/mcp-suku-vite`, so the
  CLI version never decides how a project builds.
- **server** is a package rather than a snippet to copy, so the inlining
  rules have one implementation to fix.

## Everyday commands

```bash
pnpm lint
pnpm typecheck
pnpm test             # unit and integration
pnpm build
pnpm verify:exports   # every exports path resolves to a real file
pnpm templates:check  # templates still match the examples
pnpm test:browser     # real Chromium; needs pnpm build first
```

CI runs all of them, in that order.

## Tests

Roughly 470 tests. The ones worth knowing about:

| Where | What it protects |
| --- | --- |
| `packages/vite/tests/security.test.ts` | A production build cannot contain the mock package — asserted by building with it unresolvable |
| `packages/ui/mock/tests/parity.test.tsx` | Both transports accept and reject the same shapes |
| `packages/cli/tests/create.test.ts` | Every template scaffolds, builds, and declares what it imports |
| `examples/*/tests/parity.test.tsx` | Fixtures still match what the server returns |
| `tests/browser/` | The real CLI and dev server, in a real browser |

**Prove a test can fail.** Several here are mutation-tested in place: the
alias test builds with the mock unresolvable *and* asserts that build
fails when mocking is on. A test that cannot fail is a comment with a
runtime cost.

**Watch for state that only exists on your machine.** Three CI failures
in a row came from exactly that — a stale bin shim, a workflow step
order, a shadowed npm script — and a full local suite could not have
caught any of them. When you change the build or release path, delete
`dist/` and `node_modules`, reinstall, and start over.

## Templates are generated

`packages/cli/templates/` is generated from `examples/` by
`scripts/build-templates.mjs`. Never edit a template by hand.

```bash
pnpm templates:build   # regenerate, then commit the result
pnpm templates:check   # what CI runs; fails on any drift
```

The generator rewrites only what is monorepo-specific: `workspace:*`
ranges become the published version, `tsconfig.base.json` is inlined
because a template cannot extend a path outside itself, the repository's
own tests and their dependencies are dropped, and `.gitignore` ships as
`gitignore` because npm strips that filename from a tarball — `suku
create` renames it back.

It also normalises scripts, so every template offers `dev`, `build` and
`preview` even where its example does not. The output is committed
because it ships inside the published package.

## Releasing

Changesets, with all six packages in a `fixed` group — they version in
lockstep. The reasoning, and the measurements behind it, are in
[ADR 0002](decisions/0002-versioning.md).

```bash
pnpm changeset            # describe the change
pnpm changeset:version    # apply versions (not `pnpm version`)
pnpm changeset:release    # build and publish
```

Note the script names. `pnpm version` is a built-in command that
shadows a script called `version`; it prints Node's version table and
changes nothing, which once cost a failed release.

Publishing runs from `.github/workflows/release.yml`, gated on an
`NPM_TOKEN` being present *and* the repository being the canonical one,
so a fork cannot publish.

## Conventions

- **TypeScript is strict**, including `exactOptionalPropertyTypes`. If a
  type fights you, the type is usually right.
- **Comments explain why, never what.** A comment restating the line
  below it is noise; a comment naming the bug that line prevents is
  worth more than the line.
- **No new dependency without a reason that survives being said aloud.**
- **Error messages are a feature.** "That directory is not empty" beats
  a stack trace. Expected failures throw `SukuError` or `SukuCliError`,
  which the CLI prints without a trace.

## Where the design is written down

[`docs/decisions/`](decisions/) holds the architecture decision records,
including the SDK assessment and the versioning measurements. They are
the record of *why*, written at the time the choice was made.

[`docs/security.md`](security.md) states what the framework guarantees,
where each guarantee is enforced, and the test that holds it. A change
that touches one of those rows is a change to a security requirement.
