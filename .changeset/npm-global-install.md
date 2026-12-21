---
"@code4mk-dev/suku-cli": patch
---

Document the global install as `npm install -g @code4mk-dev/suku-cli`.

The install line said `pnpm add -g`, which made pnpm look like a requirement
for using the CLI rather than a preference of the examples. Nothing about
installing or running `suku` needs pnpm, and npm is the package manager
everyone already has.
