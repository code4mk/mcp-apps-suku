# @code4mk-dev/suku-cli

## 3.0.0

## 2.0.2

### Patch Changes

- 5bc0f62: Document the global install as `npm install -g @code4mk-dev/suku-cli`.

  The install line said `pnpm add -g`, which made pnpm look like a requirement
  for using the CLI rather than a preference of the examples. Nothing about
  installing or running `suku` needs pnpm, and npm is the package manager
  everyone already has.

## 2.0.1

### Patch Changes

- cba7ff7: Fix `pnpm typecheck` failing in every scaffolded project.

  The template's `tsconfig.json` declares `types: ["node"]` — `suku.config.ts`
  imports `node:url` — but nothing declared `@types/node`. Inside this
  repository the root supplies it, so the workspace typechecks cleanly while a
  standalone project fails on its first run with `TS2688: Cannot find type
definition file for 'node'`. Present since at least 1.3.0.

  The templates now declare it, and a test asserts that every entry in a
  template's `types` has a package behind it — the repository's own typecheck
  structurally cannot catch this class of bug.

  Also removes `server/**/*` from the templates' `include`, left pointing at a
  directory that no longer exists.

## 2.0.0

### Major Changes

- 1f2063b: Suku no longer ships a server.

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
  the imports in the documented example then work unchanged.

### Minor Changes

- 1f2063b: `suku create` now defaults to the `multi-tool` template, and the picker opens
  on it.

  The default is read from a `default` flag in the template manifest rather than
  taken from the first entry, so the list's order — simplest first, as a ramp for
  anyone reading it — no longer decides what a bare `suku create` produces.
  `suku create --list` marks the default, which it did not need to when the
  default was always the first row.

  To keep the old behaviour, name it: `suku create my-app --template basic`.

## 1.3.0

### Minor Changes

- 7827880: Remove the `shared-ui` template, and trim the documentation.

  **`suku create --template shared-ui` no longer exists.** Four templates
  remain: `basic`, `mock-only`, `multi-tool`, `dashboard`. Asking for the
  removed one fails with the list of what is available rather than a stack
  trace.

  The pattern it demonstrated — several tools pointing at one UI resource
  — still works and is still documented under "Several tools to one UI",
  now with the trade-off stated: every tool loads the whole UI, and the
  branch grows a case each time, which is why all four templates keep one
  entry per tool.

  Documentation is now four pages plus the decision records. The
  specification and its implementation checklist are gone; they described
  the build of the framework rather than its use, and had started to
  disagree with the code. `docs/security-review.md` becomes
  `docs/security.md`, rewritten to lead with the two guarantees a consumer
  actually needs: no environment value reaches the bundle unless named
  `SUKU_PUBLIC_*`, and the mock is a local development tool that a
  production build will not quietly include.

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
