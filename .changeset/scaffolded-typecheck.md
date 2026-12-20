---
"@code4mk-dev/suku-cli": patch
---

Fix `pnpm typecheck` failing in every scaffolded project.

The template's `tsconfig.json` declares `types: ["node"]` — `suku.config.ts`
imports `node:url` — but nothing declared `@types/node`. Inside this
repository the root supplies it, so the workspace typechecks cleanly while a
standalone project fails on its first run with `TS2688: Cannot find type
definition file for 'node'`. Present since at least 1.3.0.

The templates now declare it, and a test asserts that every entry in a
template's `types` has a package behind it — the repository's own typecheck
structurally cannot catch this class of bug.

Also removes `server/**/*` from the templates' `include`, left pointing at a
directory that no longer exists.
