# 2. Packages version in lockstep

**Status:** accepted
**Date:** 2026-12-20

## Context

Suku publishes five packages. They have to agree on more than an API
surface:

- `react` is built on `core`'s `SukuTransport` seam.
- `vite` *generates source code* that imports `core` and `mock` by name,
  so a generated module from one version must compile against the other
  two.
- `server` reads `suku-manifest.json`, a format `vite` writes. A field
  added by one is unreadable by an older other.
- `mock` implements the same transport interface as `core`'s bridge, and
  a test asserts the two stay substitutable.

The question was whether to version them independently, as most
monorepos do, or together.

## Decision

All five move together: one version number, bumped for all of them
whenever any of them changes. This is the `fixed` group in
`.changeset/config.json`.

## Why

Independent versions would turn every release into a compatibility
matrix. With five packages that each depend on the others' internals,
"which versions work together" becomes a question with no answer short
of a table — and the first thing anyone filing an issue would have to
be asked is which combination they have.

The generated-code coupling makes this worse than usual. A consumer does
not import `core` from their entry file; the *build* writes that import.
If `vite@1.3` emits code that `core@1.1` cannot run, the error appears
in a generated module the consumer never wrote.

## It forces the first release to be 1.0.0

This was not the intent, and it is worth writing down because the
reasoning is not obvious from the config.

Changesets' `fixed` groups bump a group whose packages are below 1.0.0
straight to **1.0.0**, whatever the changeset says. A `minor` changeset
against 0.0.0 produces 1.0.0; so does one against 0.1.0. `linked`
behaves the same way. Both were measured, not assumed.

Dropping the group to keep a 0.x number does not work either.
`@code4mk-dev/mcp-suku-mock` declares `@code4mk-dev/mcp-suku-react` as a peer
dependency, and changesets treats a peer bump as breaking for the
dependent — so with no group, a `minor` listing all five produced 0.2.0
for four of them and 1.0.0 for `mock`. Versions diverge, which is the
one thing this decision exists to prevent.
`onlyUpdatePeerDependentsWhenOutOfRange` did not change it.

So lockstep and a 0.x version number are mutually exclusive here, and
lockstep is the decision with the stronger reason behind it.

**1.0.0 therefore means "first complete release", not "proven in
production".** Nothing here has run inside a shipping MCP host, and
`docs/limitations.md` leads with that. If the version number would
mislead someone more than divergent versions would confuse them, this is
the decision to revisit — not the config, which is behaving as designed.

## What it costs

A package that did not change still gets a version bump, so its
changelog has entries that say nothing about it, and someone comparing
two versions of `server` may find no difference. That is the price, and
it is smaller than the matrix.

## Alternatives considered

**Independent versions with peer ranges.** The honest version of this
needs every package to declare peer ranges on its siblings, which then
have to be widened or narrowed on every release. The ranges would be
guesses, and a wrong one fails at build time in generated code.

**A single package.** It would solve the problem outright, but a
consumer shipping to production would then install the mock transport
and the dev inspector. Keeping `mock` separately installable — and
*absent* from a production dependency tree — is worth more than the
simplicity.

## Revisit when

The packages stop sharing internals. If `server` ever reads only a
documented, versioned manifest schema rather than tracking the builder,
it could reasonably version on its own.
