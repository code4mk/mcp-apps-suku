---
"@code4mk-dev/suku-cli": minor
"@code4mk-dev/mcp-suku-core": minor
"@code4mk-dev/mcp-suku-react": minor
"@code4mk-dev/mcp-suku-mock": minor
"@code4mk-dev/mcp-suku-vite": minor
"@code4mk-dev/mcp-suku-server": minor
---

Add `useHostStyles()` to `@code4mk-dev/mcp-suku-react`.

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
