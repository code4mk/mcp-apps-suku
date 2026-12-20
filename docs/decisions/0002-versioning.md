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
