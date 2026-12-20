# Changesets

Version bumps and changelogs for the published packages.

## Versioning is locked

All five packages move together — the `fixed` group in `config.json`.
They are tightly coupled: `react` depends on `core`'s transport seam,
`vite` generates code importing `core` and `mock`, and `server` reads a
manifest format `vite` writes. Independent versions would make every
release a compatibility matrix, and the first question in every issue
report would be which combination the reporter has.

Lockstep costs an empty version bump for a package that did not change.
That is cheaper than the matrix.

It also costs the 0.x version range: a `fixed` group below 1.0.0 is
bumped straight to 1.0.0 whatever the changeset says, and removing the
group makes `mock` diverge because of its peer dependency on `react`.
Both measured. See `docs/decisions/0002-versioning.md`.

## Adding a changeset

```bash
pnpm changeset
```

Describe the change as the person affected by it would read it, not as
a commit message. The examples are ignored — they are not published.

Releasing is gated on the `NPM_TOKEN` secret. Until it is set, the
Release workflow skips rather than failing on every push.
