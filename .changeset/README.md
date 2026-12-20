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

## Adding a changeset

```bash
pnpm changeset
```

Describe the change as the person affected by it would read it, not as
a commit message. The examples are ignored — they are not published.
