# @code4mk-dev/suku-cli

## 1.2.0

### Minor Changes

- eae1ff9: Split the templates' components one per file under `src/components`,
  behind a re-export barrel.

  Every template previously kept its whole component library in a single
  file — `shared/ui.tsx` reached 433 lines in the dashboard — which is the
  shape a generated project inherits and then grows. Now each component is
  its own file, with `components/index.ts` re-exporting them, so
  `import { Card, Frame } from "@/components"` still reads as one import
  while `@/components/Card.jsx` works when you want one thing.

  The barrel re-exports and nothing else. The stylesheet is imported by the
  shell component every screen renders inside, not by the barrel, because a
  side effect there is pulled into every entry that imports any component.
  Measured on the dashboard: fifteen files behind a barrel produce
  byte-identical bundles to the single file they replaced.

  Non-component helpers moved to `src/lib`, and each app's stylesheet moved
  to `src/app.css`.

- eae1ff9: Rebuild the example and template UIs.

  The examples were thin: five-row tables, flat lists, a metric card with
  a number and a percentage. They laid out convincingly because nothing in
  them was ever long enough to wrap, and they taught anyone scaffolding
  from them a visual language that falls apart on real data.

  The templates now ship a small design system — surfaces, ink, lines,
  status and series colours, in light and dark, built on the host style
  variables so a host that sends its own theme is matched and one that
  does not still looks deliberate. On top of it: metric tiles with
  sparklines, a stacked bar chart, sticky-header tables, segmented
  controls, avatars, status pills that pair a dot with the word, and
  skeletons that hold their space instead of spinners that do not.

  The fixtures grew to match: 36 revenue rows, 14 incidents, 21 tickets,
  16 messages, 12 customers. Long subjects beside short ones, labels on
  some rows and not others — enough that truncation, wrapping and
  overflow are visible while the template is being read rather than after
  someone's own data arrives.

  Templates also declare an `@` alias for their `src`, so a tool three
  directories deep imports `@/shared/ui.jsx` instead of counting dots.

  The chart palette was validated rather than chosen: both modes pass the
  colour-vision and contrast gates against the surfaces they actually
  render on, and the revenue view ships the legend, the labels and the
  table together because the light-mode series sit below 3:1.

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
