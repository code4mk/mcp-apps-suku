# @code4mk-dev/suku-cli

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

- 65fd312: Scaffolded projects now come with Tailwind CSS v4 configured.

  Every template sets up the plugin, a `dark:` variant bound to the host's
  theme rather than the operating system's, and theme colours that read
  the host's style variables with local fallbacks.

  Tailwind is a template default, not a framework dependency: nothing in
  Suku imports it, and removing the plugin and its two packages leaves a
  working project.

  One detail is load-bearing. Suku builds each entry with Vite's root
  inside `node_modules/.suku`, and Tailwind's automatic source detection
  skips `node_modules` — so each stylesheet carries an explicit `@source`.
  Without it the build still succeeds and emits a stylesheet with no
  utilities in it, which shows up as a completely unstyled UI and no error
  anywhere.

## 1.1.0

### Minor Changes

- 3264f05: Add `useHostStyles()` to `@code4mk-dev/mcp-suku-react`.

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

- 2339dc6: Add `@code4mk-dev/suku-cli`, a globally installable `suku` command.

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

- 3264f05: Scaffolded projects now come with Tailwind CSS v4 configured.

  Every template sets up the plugin, a `dark:` variant bound to the host's
  theme rather than the operating system's, and theme colours that read
  the host's style variables with local fallbacks.

  Tailwind is a template default, not a framework dependency: nothing in
  Suku imports it, and removing the plugin and its two packages leaves a
  working project.

  One detail is load-bearing. Suku builds each entry with Vite's root
  inside `node_modules/.suku`, and Tailwind's automatic source detection
  skips `node_modules` — so each stylesheet carries an explicit `@source`.
  Without it the build still succeeds and emits a stylesheet with no
  utilities in it, which shows up as a completely unstyled UI and no error
  anywhere.

## 2.0.0

### Minor Changes

- 3264f05: Add `useHostStyles()` to `@code4mk-dev/mcp-suku-react`.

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

- 2339dc6: Add `@code4mk-dev/suku-cli`, a globally installable `suku` command.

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

- 3264f05: Scaffolded projects now come with Tailwind CSS v4 configured.

  Every template sets up the plugin, a `dark:` variant bound to the host's
  theme rather than the operating system's, and theme colours that read
  the host's style variables with local fallbacks.

  Tailwind is a template default, not a framework dependency: nothing in
  Suku imports it, and removing the plugin and its two packages leaves a
  working project.

  One detail is load-bearing. Suku builds each entry with Vite's root
  inside `node_modules/.suku`, and Tailwind's automatic source detection
  skips `node_modules` — so each stylesheet carries an explicit `@source`.
  Without it the build still succeeds and emits a stylesheet with no
  utilities in it, which shows up as a completely unstyled UI and no error
  anywhere.
