---
"@code4mk-dev/suku-cli": major
"@code4mk-dev/mcp-suku-core": major
"@code4mk-dev/mcp-suku-react": major
"@code4mk-dev/mcp-suku-vite": major
"@code4mk-dev/mcp-suku-mock": major
---

Suku no longer ships a server.

`@code4mk-dev/mcp-suku-server` is removed, and the templates no longer
scaffold a `server/` directory. A Suku build is a directory and a manifest;
which language registers it is the user's decision, and shipping a TypeScript
server in every scaffolded project made that decision for them.

**docs/serving.md** is the replacement: the manifest contract, the five steps
a server performs, and the four inlining traps that otherwise fail silently —
written so a server in any language can follow it. A worked TypeScript
implementation lives in `reference/server`, which the repository's end-to-end
tests run, so it is verified rather than merely written down.

To keep the previous behaviour, copy `reference/server/src` into your project;
the imports in the documented example then work unchanged. An install already
pinned to `@code4mk-dev/mcp-suku-server@1.3.0` keeps working — that version
stays on the registry — but it receives no further releases, so it will not
move with the rest of the framework.
