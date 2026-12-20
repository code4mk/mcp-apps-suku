---
"@code4mk-dev/suku-cli": minor
"@code4mk-dev/mcp-suku-core": minor
"@code4mk-dev/mcp-suku-react": minor
"@code4mk-dev/mcp-suku-mock": minor
"@code4mk-dev/mcp-suku-vite": minor
"@code4mk-dev/mcp-suku-server": minor
---

Add `@code4mk-dev/suku-cli`, a globally installable `suku` command.

`suku create my-app` scaffolds a complete MCP App from one of five
templates — basic, mock-only, multi-tool, shared-ui and dashboard — each
generated from the example of the same name, so what you scaffold is the
code the test suite runs on.

The CLI implements `create` and nothing else. `dev`, `build`, `preview`,
`entries` and `mock` are handed to the `@code4mk-dev/mcp-suku-vite`
installed in your project, so the CLI version never decides how a
project builds.
