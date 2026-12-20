---
"@code4mk-dev/suku-cli": minor
---

`suku create` now defaults to the `multi-tool` template, and the picker opens
on it.

The default is read from a `default` flag in the template manifest rather than
taken from the first entry, so the list's order — simplest first, as a ramp for
anyone reading it — no longer decides what a bare `suku create` produces.
`suku create --list` marks the default, which it did not need to when the
default was always the first row.

To keep the old behaviour, name it: `suku create my-app --template basic`.
