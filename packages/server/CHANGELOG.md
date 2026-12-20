# @code4mk-dev/mcp-suku-server

## 1.3.0

## 1.2.0

### Minor Changes

- eae1ff9: Request sandbox permissions, and warn about assets nothing can load.

  `registerSukuResource` now takes `permissions`, emitted as the spec's
  `_meta.ui.permissions`: `camera`, `microphone`, `geolocation`,
  `clipboardWrite`. A UI that records audio or video could not ask for
  access before this — the field existed in the SDK and Suku never wrote
  it. A name the spec does not define now fails the build, because a host
  silently ignores one it does not recognise.

  Playing media never needed a permission; capturing always did.

  The build also warns when an entry emits a file nothing will load.
  Without `assetBaseUrl` the document is served as a self-contained
  string, so a font or image over `assetsInlineLimit` — emitted as its own
  file and referenced only by a `url(...)` in the CSS — resolves against a
  directory that is not there. The stylesheet loads, the rule applies, the
  fetch fails, and the browser falls back with nothing logged anywhere.
  The warning names the file and the two ways out.

  `build.outDir` is now covered by a test for the split layout — a project
  that builds into a sibling package's `ui/` directory. It already worked;
  nothing pinned it, and the build empties each entry's own folder rather
  than the whole output directory, which is what makes sharing that
  directory with hand-written files safe.

## 1.1.0

### Minor Changes

- 65fd312: Add `useHostStyles()` to `@code4mk-dev/mcp-suku-react`.

  Call it once at the root of an entry and the UI follows its host: the
  theme goes on `data-theme` (what CSS and Tailwind's `dark:` variant
  select on), `color-scheme` is set to match so the browser themes
  scrollbars and `light-dark()` resolves, and every variable the host
  sends in `hostContext.styles.variables` is applied to the document
  element. All of it is reverted on unmount.

  It reads the host context rather than the SDK's `App`, so it works on
  both transports — a fixture can supply `host: { theme, styles }`, which
  means host theming can be seen and tested with no host running.

  The SDK's own `useHostStyleVariables(app, context)` is still re-exported
  under its own name, for code that holds an `App` directly.

- 65fd312: Add `@code4mk-dev/suku-cli`, a globally installable `suku` command.

  `suku create` scaffolds a complete MCP App from one of five templates —
  basic, mock-only, multi-tool, shared-ui and dashboard — each generated
  from the example of the same name, so what you scaffold is the code the
  test suite runs on.

  Run it with anything missing and it asks: a prompt for the directory, an
  arrow-key list for the template. A flag is never re-asked, and nothing
  is asked unless both stdin and stdout are terminals — in CI or behind a
  pipe a missing argument fails with a message, because a prompt there
  does not fail, it hangs. `--yes` takes the defaults anywhere.

  The CLI implements `create` and nothing else. `dev`, `build`, `preview`,
  `entries` and `mock` are handed to the `@code4mk-dev/mcp-suku-vite`
  installed in your project, so the CLI version never decides how a
  project builds.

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
