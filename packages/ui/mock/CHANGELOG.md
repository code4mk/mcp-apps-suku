# @code4mk-dev/mcp-suku-mock

## 1.0.0

### Minor Changes

- acdf8a7: First release.

  Build MCP Apps with React and TypeScript. Each tool's UI builds into its
  own directory with its own runtime and assets, so a tool can be copied
  out and served alone.

  Develop with no MCP server and no host: a mock transport feeds components
  realistic data from fixtures typed against your own tool contracts.
  Switching to the real bridge is one environment variable, not a code
  change — the generated runtime module's production branch never mentions
  the mock package.

  Includes a CLI (`suku dev`, `build`, `preview`, `entries`, `mock check`,
  `mock status`), a dev server with a preview route per tool, a dev
  inspector for scenarios, host context and call replay, and
  `@code4mk-dev/mcp-suku-server` for serving the output from any TypeScript MCP
  server. A dependency-free Python equivalent ships with the multi-tool
  example and produces byte-identical documents.

  The version number means "first complete release", not "proven in
  production": this has not yet run inside a shipping MCP host. See
  docs/limitations.md before building on it.

### Patch Changes

- Updated dependencies [acdf8a7]
  - @code4mk-dev/mcp-suku-core@1.0.0
  - @code4mk-dev/mcp-suku-react@1.0.0
