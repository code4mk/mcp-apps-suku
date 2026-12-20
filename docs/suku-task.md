# Suku — Task List

Implementation checklist for `mcp-apps-suku`, derived from `docs/suku-spec.md`.

Section references in brackets point at the spec, e.g. `[§11.4]`.

**Rules of engagement**

- One phase at a time. Do not start the next phase until the current one's exit criteria pass.
- The repo must build and test green at the end of every phase.
- Write tests alongside implementation, not after.
- Never use `@chp` or the `Soku` spelling. Packages are `@code4mk-dev/mcp-suku-{name}`. `[§3]`

**Status key:** `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked

**Progress:** 414 done, 5 remaining — everything that does not need a shipping MCP host or npm credentials.

---

## Phase 0 — Repository Setup

- [x] Initialize git repository (`git init`) — the working tree is not yet a repo
- [x] `pnpm-workspace.yaml` covering `packages/**` and `examples/**`
- [x] Root `package.json` with workspace scripts: `build`, `test`, `lint`, `typecheck`
- [x] `tsconfig.base.json` with `strict: true`
- [x] `turbo.json` task graph
- [x] `vitest.config.ts` at root, workspace-aware
- [x] `eslint.config.js`
- [x] `.gitignore` — include `.env.local`, `dist`, `node_modules` `[§13.7]`
- [x] `.env.example` documenting every `SUKU_*` variable `[§13.7]`
- [x] `LICENSE`
- [x] `README.md` skeleton
- [x] CI workflow: install, typecheck, lint, test, build
- [x] Lint rule or dependency-cruiser check enforcing package boundaries `[§22]`

**Exit:** `pnpm install && pnpm test` runs clean on an empty workspace.

---

## Phase 1 — Foundation (`@code4mk-dev/mcp-suku-core`)

### Investigation (do first, before writing code)

- [x] Install `@modelcontextprotocol/ext-apps` — **v2.2.0**
- [x] Read `spec.types.d.ts`; list the real result/context/capability types `[§23]`
- [x] Review the official React integration — no tool-data hook exists; Suku's is additive
- [x] **Architecture assessment written** → [`decisions/0001-sdk-assessment.md`](decisions/0001-sdk-assessment.md) `[§24]`
- [x] Confirm the bridge fits behind `SukuTransport` — **yes**, no workarounds needed
- [x] Resolve invocation delivery — **`hostContext.toolInfo` + four events; SDK does not buffer**
- [x] Read `src/server/index.ts`; confirm `registerAppTool`, `registerAppResource`, `RESOURCE_MIME_TYPE` signatures — done in Phase 5; all four examples use them over real stdio
- [x] Confirm `McpUiResourceCsp` / `McpUiResourcePermissions` shape — done in Phase 4; `resourceMeta` emits both, asserted in `strategies.test.ts`

### Package scaffold

- [x] Create `packages/ui/core` as `@code4mk-dev/mcp-suku-core`
- [x] `package.json`: exports map, types, build script, no React dependency
- [x] Confirm the package does **not** depend on `@code4mk-dev/mcp-suku-mock`

### Contracts

- [x] `SukuRuntimeStatus` union `[§11.2]`
- [x] `SukuRuntime` interface, typed with real SDK types, no `unknown` where a concrete type exists `[§11.3]`
- [x] `SukuTransport` interface `[§11.4]`
- [x] `SukuInvocation` interface `[§10.4]`
- [x] **`SukuToolMap` empty interface, for consumer declaration merging** `[§13.3]`
- [x] `SukuToolResult`, `SukuHostContext`, `SukuHostCapabilities`, `SukuEventName`, `SukuEventHandler`
- [x] `SukuError` type, shared by bridge and mock paths `[§13.13]`
- [x] Deliberate public type exports from the package index

### Invocation context `[§10.4]`

- [x] **Confirmed how the SDK delivers it** → ADR 0001
- [x] **Register `toolinput` / `toolinputpartial` / `toolresult` / `toolcancelled` listeners BEFORE `app.connect()`** — the SDK does not buffer; late listeners lose data
- [x] Buffer the latest value of each in the runtime
- [x] Assemble identity from `getHostContext().toolInfo`, data from the events
- [x] `runtime.getInvocation()` as a **synchronous accessor over the buffer**
- [x] Absent `toolInfo` returns `null`, never throws (global/thread entrypoints)
- [x] Preserve unknown `McpUiHostContext` fields — context is passed through, never reconstructed; transport.test.ts
- [x] Event emitted when the host sends an updated result
- [x] Typed against `SukuToolMap` where declared
- [x] **Race test: dispatch `toolresult` before any component mounts, assert it renders**

### Implementation

- [x] Bridge transport over the official SDK
- [x] `createSukuRuntime({ transport? })`, defaulting to the bridge `[§11.4]`
- [x] Lifecycle: `initialize`, state transitions, `dispose`
- [x] Guard against duplicate initialization `[§11.5]`
- [x] Tool invocation with `AbortSignal` support
- [x] Event subscription returning an unsubscribe function
- [x] Host context accessor
- [x] Capability accessor, with safe absence semantics `[§14]`
- [x] Error normalization preserving SDK error behavior
- [x] Result validation, shared by both transports — `validateToolResult` in `core`, called by the bridge and the mock. One function, not two that agree by inspection. §13.13.1

### Tests `[§16.1]`

- [x] Runtime initialization
- [x] Runtime disposal and listener cleanup
- [x] Duplicate initialization rejected
- [x] Connection state transitions
- [x] Tool invocation
- [x] Error handling
- [x] Event subscription and unsubscribe
- [x] Context updates
- [x] Capability detection
- [x] Transport injection accepted
- [x] A scripted stub transport and the bridge produce identical runtime behavior — parity.test.tsx renders one component against both and compares DOM

**Exit:** framework-independent core, injectable transport, no React, tests green.

---

## Phase 2 — React (`@code4mk-dev/mcp-suku-react`)

### Package scaffold

- [x] Create `packages/ui/react` as `@code4mk-dev/mcp-suku-react`
- [x] React and React DOM as peer dependencies `[§12.3]`
- [x] Confirm no dependency on the mock package

### Implementation

- [x] `SukuProvider`, creating a runtime, or accepting one via the `runtime` prop `[§12.1]`
- [x] React context
- [x] Initialization in an effect, never during render `[§12.3]`
- [x] Cleanup on unmount
- [x] Duplicate-runtime prevention under Strict Mode double-invoke
- [x] `useSuku()`
- [x] `useMcpApp()`
- [x] **`useToolInvocation()` — initial data from the invoking tool call** `[§10.4]`
- [x] Returns `null` with no context; re-renders on result update
- [x] Narrowing on `toolName` typed via `SukuToolMap`
- [x] Optional `useToolInput()` / `useToolResult()` wrappers, not a second source of truth
- [x] `useMcpTool(name)` — `call`, `data`, `loading`, `error`, `reset` `[§12.2]`
- [x] Document that `useMcpTool` is for follow-up calls, not initial data
- [x] Concurrent invocation safety; stale responses discarded
- [x] Access to the original MCP result
- [x] `useHostContext()`
- [x] `useHostCapabilities()`
- [x] `useHostStyles()`
- [x] `useMcpEvents()`
- [x] `useMcpResource()`

### Tests `[§16.2]`

- [x] Provider initialization
- [x] Provider cleanup
- [x] Each hook's behavior
- [x] Loading state
- [x] Result state
- [x] Error state
- [x] Concurrent requests
- [x] React Strict Mode
- [x] Unmount mid-request
- [x] Externally supplied runtime honored

**Exit:** a React component tree drives tool calls through the runtime.

---

## Phase 3 — Mock Layer (`@code4mk-dev/mcp-suku-mock`)

> Deliberately ahead of the build pipeline: it unblocks UI work and is the cheapest way to test Phases 1–2. `[§20]`

### Package scaffold

- [x] Create `packages/ui/mock` as `@code4mk-dev/mcp-suku-mock`
- [x] Depends on core; React as an **optional** peer `[§4.1]`
- [x] Separate `./react` export so the core mock is React-free
- [x] Documented as a `devDependency` in all examples and docs

### Fixtures

- [x] `defineMocks()` with fixture typing against `SukuToolMap` `[§13.3]`
- [x] **Invocation fixtures** — `invocation: { toolName, input, result? }` `[§13.3]`
- [x] `invocation.result` defaults to that tool's fixture — transport.test.ts
- [x] Explicit invocation `result` overrides the default — transport.test.ts
- [x] Scenario can override `invocation`, including to `null` — transport.test.ts; `in` check preserves the difference between absent and null
- [x] Omitted `invocation` yields `null` — transport.test.ts
- [x] Entry-scoped fixtures can set their own `invocation` — multi-tool per-entry mocks; dev.test.ts
- [x] Static object fixtures — transport.test.ts
- [x] Fixtures as functions of tool arguments `[§13.4]` — transport.test.ts
- [x] Async fixture functions — transport.test.ts
- [x] Per-call varying fixtures, for retry paths — transport.test.ts
- [x] Fixture file template carrying the "no real credentials or customer data" warning `[§17]` — defineMocks JSDoc; every example

### Transport

- [x] Mock transport implementing `SukuTransport`, no extra public surface `[§13.13]` — parity.test.tsx
- [x] In-process resolution; no simulated `postMessage` or wire format `[§13.2]` — mock/tests/security.test.ts
- [x] Latency, fixed and range forms — transport.test.ts
- [x] `latency: "never"` holding the loading state `[§13.5]` — transport.test.ts
- [x] `errorRate` random failures — transport.test.ts
- [x] Error fixtures producing the real error type — transport.test.ts
- [x] Results passing the same validation as real results — `parity.test.tsx` asserts both transports reject the same shapes, and documents the one deliberate difference
- [x] `strict` mode rejecting unfixtured tools; non-strict warns and returns empty — transport.test.ts

### Scenarios

- [x] Named scenario override sets `[§13.5]` — transport.test.ts
- [x] `"*"` wildcard merging under tool-specific entries — transport.test.ts
- [x] Scenario precedence: URL → CLI → env → config → default — settings.test.ts, virtual.ts
- [x] Runtime scenario switching emitting host-context events — transport.test.ts

### Mock host

- [x] Theme, display mode, locale, styles, safe area `[§13.6]` — transport.test.ts
- [x] Capability list, with **minimal defaults** so degradation paths surface early — transport.test.ts
- [x] Absent capability behaving exactly as on a real host that lacks it — mock/tests/security.test.ts
- [x] Runtime theme and display-mode switching — inspector.test.ts

### Environment toggle `[§13.7]`

- [x] Parse `SUKU_MOCK` truthy/falsy spellings (`1/true/on`, `0/false/off`)
- [x] Parse `SUKU_SCENARIO`, `SUKU_MOCK_LATENCY` (incl. `120-400`), `SUKU_MOCK_ERROR_RATE`, `SUKU_MOCK_INSPECTOR`, `SUKU_MOCK_STRICT`
- [x] Resolution precedence: CLI → env → config → default — settings.test.ts
- [x] Resolved-settings object reporting the **source** of each value — settings.test.ts; `suku mock status`
- [x] Off path: no fixture loading, no inspector, bridge transport — exclusion.test.ts, security.test.ts

### Fixture discovery `[§13.9]`

- [x] `src/tools/{entry}/mocks.ts` — used by multi-tool, mock-only, dashboard
- [x] `src/mocks/{entry}.ts` — virtual.ts discovery
- [x] `src/mocks/index.ts` — every example
- [x] Entry-scoped fixtures merging over shared, per tool name — dev.test.ts; mock check on two examples

### Programmatic API `[§13.10]`

- [x] `createMockRuntime({ mocks, scenario, latency })`
- [x] `MockSukuProvider` wrapping `SukuProvider`
- [x] `runtime.calls()` / `runtime.calls(name)` — transport.test.ts
- [x] `runtime.reset()` — transport.test.ts
- [x] `runtime.setScenario()` — transport.test.ts, inspector.test.ts
- [x] `runtime.emitHostContext()` — transport.test.ts

### Tests `[§16.3]`

- [x] Static, dynamic, and async fixtures resolve — transport.test.ts
- [x] Latency applied, including range form — transport.test.ts
- [x] `latency: "never"` holds loading — transport.test.ts, scenarios.test.tsx
- [x] Error fixtures produce the real error type — transport.test.ts
- [x] Scenario precedence — settings.test.ts
- [x] `"*"` merge order — transport.test.ts
- [x] Strict and non-strict unfixtured behavior — transport.test.ts
- [x] Entry-scoped fixtures merge over shared — dev.test.ts
- [x] Mock capability absence matches real absence — mock/tests/security.test.ts
- [x] Call recording and `reset()`
- [x] Scenario switching emits host events — transport.test.ts
- [x] `SUKU_MOCK` spelling variants parse — settings.test.ts
- [x] CLI beats env beats config beats default — settings.test.ts
- [x] `SUKU_MOCK=false` yields the bridge with no fixture loading — exclusion.test.ts, dev.test.ts
- [x] No `mock` config and no env var runs on the bridge — security.test.ts
- [x] Project builds and runs with the mock package uninstalled — security.test.ts — aliased unresolvable, and the alias is proven to bite

### Browser verification `[§16.6]`

- [x] Playwright set up
- [x] One example running under **plain Vite** with a hand-written `index.html` — `render.spec.ts`, built with no Suku plugin and no virtual module, rendering an invocation and a tool call. This is the adoption path for an app that already has a Vite build, and the sharpest test of the transport seam: every other build test goes through the plugin, so a runtime that secretly needed the generated module would pass all of them.
- [x] Entry renders from fixtures in a real browser — dev.spec.ts
- [x] Scenario switching changes rendered output — dev.spec.ts

> **Scope boundary:** there is no `suku dev` until Phase 4. Verify Phase 3 with Vitest, Playwright, and the bare-Vite example. Do not build a dev server here — it belongs to Phase 4 and would be discarded.

**Exit:** a React MCP App UI renders from fixtures in a browser under plain Vite, with no server and no host — and the same app runs on the bridge when `SUKU_MOCK=false`.

---

## Phase 4 — Multi-entry Build (`@code4mk-dev/mcp-suku-vite`)

### Package scaffold

- [x] Create `packages/vite` as `@code4mk-dev/mcp-suku-vite`
- [x] Depends on Vite and core; **not** on any MCP server implementation

### Configuration `[§7]`

- [x] `defineSukuConfig()`
- [x] App name, entries, entry identifiers
- [x] Build options: `outDir`, `format`, `sourcemap`
- [x] Resource URI prefix
- [x] Shared dependencies, asset handling
- [x] `mock` block, optional in full
- [x] Runtime validation of external configuration, with useful error messages
- [x] Automatic entry discovery, with explicit config always available

### Transport selection `[§7.3]`

- [x] `virtual:suku/runtime`, resolved from the mock settings
- [x] Production branch names neither the mock package nor any fixture
- [x] `client.d.ts` so the module resolves by type
- [x] Direct mock-package import from a production entry is a build error
- [x] The error names `virtual:suku/runtime` as the fix

### Build pipeline `[§8]`

- [x] HTML entry document generation — consumer writes no HTML
- [x] **One Vite build per entry, each with its own `outDir`** `[§8.3]`
- [x] Parallel per-entry builds
- [x] Per-entry failure reported per entry; fails the overall command
- [x] One output directory per tool, with its own `assets/` folder `[§8.2]`
- [x] Content-hashed asset filenames
- [x] Shared components compiled into each tool's own bundle
- [x] Verify no shared chunk can be emitted across tools
- [x] Entry identifier drives directory name, manifest, dev route, resource URI `[§7.2]`
- [x] Optional `format: "singlefile"` — one self-contained document per tool `[§8.6]`

### Asset resolution `[§8.4]`

- [x] Strategy B (default): emit separate files, inline at serve time
- [x] Strategy A: `assetBaseUrl` rewriting asset references to absolute URLs
- [x] Emit the asset origin into the **resource CSP** and domain metadata
- [x] Build fails when `assetBaseUrl` is set and those declarations cannot be emitted
- [x] **Subresource Integrity hashes for remote assets, default on for Strategy A**
- [x] Record `integrity` per asset in the manifest
- [x] `--validate` reports the configured strategy and fails on incomplete config
- [x] Document the three controls — resource CSP, origin CORS, host allowlist — and that they are distinct
- [x] Document deployment ordering: publish assets before registering HTML; retain old assets while referenced
- [x] Document the inline-rendering constraint that motivates both strategies

### Mock injection and exclusion `[§8.4]`

- [x] Dev: inject the mock transport when mocking resolves on
- [x] Build: resolve the mock package to an empty module, or fail if reachable
- [x] `define` `import.meta.env.SUKU_MOCK` and `SUKU_SCENARIO` as literals
- [x] Exclude fixture modules from the production module graph
- [x] **Build error**, not warning, on a fixture statically imported from a production entry
- [x] Inject only documented `SUKU_*` keys — never spread the environment
- [x] `loadEnv` with the `SUKU_` prefix across the `.env` cascade

### Manifest `[§9]`

- [x] Versioned TypeScript manifest interface, **schema version 1**
- [x] Emit `suku-manifest.json`
- [x] App identity, every entry, resource URIs
- [x] Per-entry `dir` and `file`
- [x] **Per-entry `assets` list, in load order, with types**
- [x] `format` and `assetBaseUrl` recorded
- [x] Relative paths only — no machine-specific absolutes
- [x] Deterministic across identical builds, including asset ordering
- [x] Schema validation
- [x] A server can build a working document from the manifest alone
- [x] `"mock": true` flag for mock bundles `[§15.3]`

### Build validation

- [x] Every UI independently loadable
- [x] Each tool's HTML references only its own directory
- [x] No shared chunks across tools
- [x] No missing CSS or asset references
- [x] No dependency on another entry's output
- [x] Unique resource URIs

### Tests `[§16.4]`

- [x] Multiple entries discovered
- [x] Explicit entries accepted
- [x] Invalid entries rejected
- [x] One directory emitted per entry
- [x] Each entry's HTML references only its own directory
- [x] **No shared chunk emitted across entries**
- [x] **Deleting every other entry directory leaves an entry working**
- [x] Asset filenames content-hashed
- [x] A change in one tool leaves other tools' hashes unchanged
- [x] Shared components compile into each entry's bundle
- [x] Manifest generated and schema-valid at version 1
- [x] Manifest lists every asset, in load order, with correct types
- [x] A server can build a working document from the manifest alone
- [x] Unique resource URIs
- [x] No missing asset references
- [x] Strategy A rewrites asset URLs to the configured base
- [x] Strategy A without domain declarations fails the build
- [x] Strategy B inlining yields a document with no external references
- [x] `format: "singlefile"` yields one self-contained document per tool
- [x] Per-entry build failure reported per entry, fails the command
- [x] No mock code in production output
- [x] No fixture data string in any emitted file — HTML, JS, or CSS
- [x] Fixture imported from a production entry fails the build
- [x] No non-`SUKU_*` `.env` value in any emitted file
- [x] `SUKU_MOCK=true` build produces a manifest-flagged mock bundle

### Browser tests `[§16.6]` — **moved to Phase 6**

Deferred, with the reason recorded rather than silently skipped: three of
these need a dev server and an inspector, both of which are Phase 6, and
Playwright should be set up once for the whole set rather than twice.
The build-level guarantees they would cover are asserted structurally in
Phase 4 (asset references resolve, no cross-entry references, a tool
directory survives its siblings being deleted); the browser tests add
*rendering* evidence on top, which is worth having but is not what gates
this phase.

- [x] A built entry loads and renders in a real browser — render.spec.ts
- [x] Strategy B: inlined document renders with no network requests — render.spec.ts
- [x] Strategy A: assets load from the configured origin — render.spec.ts
- [x] Strategy A: unreachable origin fails **visibly**, not silently — render.spec.ts
- [x] A document rendered through `srcdoc` renders correctly — render.spec.ts
- [x] SRI mismatch is surfaced, not swallowed — render.spec.ts
- [x] A tool directory copied alone, siblings deleted, still renders — render.spec.ts
- [x] Dev server serves every entry route `[Phase 6]` — done
- [x] Inspector mounts in dev, absent in production build `[Phase 6]` — dev.spec.ts

**Exit:** four independent per-tool directories from one project, no shared chunks, no mock code.

---

## Phase 5 — Server Integration

### Server package `[§18.3]`

- [x] `@code4mk-dev/mcp-suku-server`, so the helper is not copy-pasted
- [x] Base entry point imports no MCP SDK; registration on `./mcp`
- [x] Structural types checked against the SDK's own at compile time

### TypeScript server example `[§18.1]`

- [x] Example server reading `suku-manifest.json`
- [x] `registerAppTool` for four tools
- [x] `registerAppResource` with `RESOURCE_MIME_TYPE`
- [x] `_meta.ui.resourceUri` wiring `[§10]`
- [x] **Asset inlining helper, as reusable code not an inline snippet** `[§18.3]`
- [x] Strategy A variant: serve assets over HTTP with CSP and domain declarations
- [x] Structured content results
- [x] Text-only fallback on every tool `[§10.3]`
- [x] Visibility examples: `model`, `app`, and both `[§10.2]`

### Inlining helper, both languages `[§18.3]`

- [x] Takes a manifest and entry id, returns one self-contained HTML string
- [x] Uses manifest asset order, not a re-parse of the HTML
- [x] **Escapes `</script>` sequences inside bundled content**
- [x] Deterministic for identical inputs
- [x] Changes nothing beyond asset references
- [x] Fails loudly on a missing asset rather than emitting a partial document
- [x] Test: output has no external references
- [x] Test: a bundle containing a `</script>` literal still loads

### Python FastMCP example `[§18.2]` — **built, then removed**

Built and passing (26 Python tests, byte-identical output asserted
against the TypeScript server), then removed along with
`crosslanguage.test.ts`: one reference server is the supported surface,
and a second that nobody maintains decays into a worked example of an
older manifest. §18.2 now states the properties any implementation must
hold instead of shipping one.

- [x] ~~Verify FastMCP APIs against the installed version before writing~~
- [x] ~~Read the Suku manifest~~
- [x] ~~Read generated HTML~~
- [x] ~~Register UI resources with the correct MIME type~~
- [x] ~~Associate tools with resource URIs~~
- [x] ~~Structured content and text fallback~~

### Tests `[§16.5]`

- [x] Tool-to-resource mapping
- [x] Many-to-one shared resource
- [x] Text fallback present
- [x] **Parity test:** same component tree, same payload, same rendered output under fixtures and under the real server

### Cross-language parity

- [x] Both helpers produce byte-identical documents for the same build

**Exit:** complete multi-tool MCP application, both server languages working. Done.

Verified end to end: the example builds four tools, both servers serve
them over stdio, and the fixture-drift parity test renders the same
component from fixtures and from the real server.

---

## Phase 6 — Developer Experience

### CLI `[§15.1]`

- [x] `suku dev`
- [x] `suku dev --mock` / `--no-mock`
- [x] `suku dev --scenario <name>`
- [x] `suku build`
- [x] `suku build --validate`
- [x] `suku preview`
- [x] `suku entries` — entries, URIs, fixture coverage
- [x] `suku mock check` — unused fixtures, unfixtured calls, shape mismatches
- [x] `suku mock status` — resolved settings and each value's source

### Dev server `[§13.12]`

- [x] Per-entry preview routes under `/__suku/`
- [x] Startup banner: entries, scenarios, transport **and its source**
- [x] Watch source, fixture, and `.env` files
- [x] Re-resolve or restart on `.env` change — never keep stale values
- [x] Report build and fixture errors clearly

### Inspector `[§13.11]`

- [x] Floating panel, rendered outside the application root
- [x] Connection status and active transport
- [x] Scenario switcher
- [x] Tool call log: name, args, result, duration, error
- [x] Replay a logged call
- [x] Host context editor: theme, display mode, capabilities, locale
- [x] Latency override slider
- [x] "Force next call to fail" toggle
- [x] Collapsible; does not steal keyboard focus
- [x] Never present in a production build

### Static mock deploy `[§15.3]`

- [x] `SUKU_MOCK=true` build produces a fixture-driven bundle
- [x] Manifest flagged `"mock": true`
- [x] Prominent build warning
- [x] `--validate` refuses to run on a mock bundle

### Added during Phase 6

- [x] Fixture settings resolution moved from the mock package to the Vite package — it is build tooling, and the Vite package must not depend on the mock runtime
- [x] `mock check` loads fixture modules instead of parsing them; the regex version reported nested `structuredContent` keys as tool names
- [x] `mock check` counts a fixture reached through the invocation as used
- [x] A configured `mock.fixtures` path that does not exist is a named configuration error, not a bundler resolve failure
- [x] Dev selects fixtures per preview route, so each tool opens with its own invocation `[§13.9]`
- [x] `createRuntime()` takes the same arguments on both branches; the plugin generates `appInfo` `[§7.3]`
- [x] `version` resolved from the project's package.json for the host handshake
- [x] Visible on-page guard for a failed remote asset: unreachable origin, blocked by CSP, or integrity mismatch `[§8.4]`
- [x] Generated-module parse tests — a lost backslash in a template literal emitted `//$/`

### Browser tests `[§16.6]`

- [x] A built entry renders in a real browser
- [x] The emitted stylesheet applies
- [x] Every entry renders
- [x] A tool directory copied alone, siblings deleted, still renders
- [x] A single-file document renders with no network requests at all
- [x] A single-file document renders through `srcdoc`
- [x] A multi-file build fails from `file://` where an inlined one works `[§8.4]`
- [x] Strategy A loads assets from the configured origin
- [x] Strategy A integrity attribute accepted for untouched bytes
- [x] Strategy A unreachable origin fails visibly
- [x] Strategy A integrity mismatch surfaced
- [x] Dev server renders every entry route
- [x] Each entry opens with its own invocation
- [x] A scenario applies from the query string
- [x] The root page lists and links every entry
- [x] Inspector mounts in dev, outside the application root
- [x] Inspector starts collapsed and expands
- [x] Inspector logs a call the UI makes
- [x] Inspector switches scenario without a reload
- [x] Inspector switches the host theme
- [x] Inspector absent from a production build, in the browser and in the bytes

**Exit:** a developer can work productively without reading this spec.

---

## Phase 7 — Production Readiness

### Examples `[§19]`

- [x] `examples/basic` — one tool, one UI
- [x] `examples/multi-tool` — four tools, four entries
- [x] `examples/shared-ui` — three tools, one resource
- [x] `examples/dashboard` — metrics, table, search, filters, loading and error states
- [x] `examples/mock-only` — no server package at all; the reference for fixture style
- [x] Every example runs from a clean clone with documented commands

### Security `[§17]`

- [x] Security review against all **eighteen** requirements — `docs/security-review.md` (the spec grew past fourteen)
- [x] Confirm no secrets reachable in frontend builds
- [x] CSP metadata and declared connection/resource domains configurable
- [x] Generated resource metadata validated
- [x] Test: unrelated `.env` value never reaches build output
- [x] Test: mocking a capability grants no access the real host would deny
- [x] Fixture template carries the no-real-data warning

### Added during Phase 7

- [x] Fixed: `suku` was missing on a fresh clone. pnpm skips a bin shim whose target does not exist at install time, and `dist/` is generated — so the command existed only on a machine that had built before. The bin now points at a committed launcher; `binary.test.ts` asserts the target is tracked by git.
- [x] Fixed: the cross-language CI guard fired in the step before its prerequisites were installed. Gated on `SUKU_CROSSLANG`, set only by the step that provides them.

- [x] Fixed: every `SUKU_*` variable reached the client bundle `[§17.3]`
- [x] Fixed: `defineMocks` documented a scenario shape that no longer exists
- [x] Fixed: the tool map's `result` side was silently inert — `SukuToolOutput` reads `result:`, examples declared `output:` `[§13.3]`
- [x] Added `AssertToolsTyped`, a compile-time guard every example uses
- [x] Fixed: Vite plugin types are not nominally checkable across duplicate installs; `plugins` is now a passthrough
- [x] Fixed: the CLI deadlocked as a real process (ESM re-entry during top-level await; exit 13, no output)
- [x] Subprocess CLI tests — in-process tests cannot see that failure
- [x] ~~Python installed and run in CI~~ — removed with the Python example
- [x] Bundle size measured and budgeted — `examples/dashboard/tests/size.test.ts`

### Host compatibility

- [ ] Test against at least two real MCP hosts — **blocked:** needs a shipping host
- [ ] Document per-host capability differences and gaps — **blocked** with the host testing above; the mock can simulate a gap but cannot tell you which host has it
- [x] Confirm graceful degradation when optional capabilities are missing — mock-only settings UI; mock/tests/security.test.ts

### Release

- [x] Build optimization pass — measured rather than guessed: 137 KB gzipped per entry, three entries within 1%, held by `dashboard/tests/size.test.ts`. Most of it is React; the shared component library is a small fraction, so cross-tool chunk splitting would save little and would couple resources the protocol treats as independent. No change made, deliberately. See `docs/limitations.md`.
- [x] Public API stabilization review — every package's exports audited by `verify:exports`; `validateToolResult` added to core's surface this phase
- [x] Root README
- [x] Per-package API docs — a README per package, shipped in the tarball
- [x] Architecture decision records — `docs/decisions/`
- [x] Documented limitations — `docs/limitations.md`
- [x] Mock layer documented as a first-class workflow — README, mock-only example, package README
- [x] Changesets, versions locked across all five packages — ADR 0002
- [x] CI/CD publish pipeline — `.github/workflows/release.yml` (never run)
- [ ] Publish all packages under `@code4mk` — **needs an npm token and the user's go-ahead**
- [ ] Verify installed package names match `@code4mk-dev/mcp-suku-*` — after the first publish

**Exit:** Suku v1.0.

---

## Acceptance Criteria Tracking `[§21]`

- [x] 1. Developer can create an MCP App with React and TypeScript — four examples, each building and running
- [x] 2. A project can contain multiple independent UI entry files — `multi-tool` (4), `mock-only` (4), `dashboard` (3)
- [x] 3. Four or more UI applications build independently — `multi-tool` and `mock-only` build 4 each, one Vite build per entry
- [x] 4. Each UI has its own independent output directory, with no shared chunks — `build.test.ts`; `dashboard/tests/size.test.ts` asserts every asset is inside the entry that lists it
- [x] 5. Each UI has a unique resource URI — `build.test.ts`, `config.test.ts`
- [x] 6. A manifest describes all generated resources — `manifest.test.ts`, `build.test.ts`
- [x] 7. Multiple tools can reference one UI resource — `shared-ui` — three tools, one URI, asserted over stdio
- [x] 8. Each UI has its own runtime instance — `provider.test.tsx` — separate providers get separate runtimes, and calls do not cross
- [x] 9. React hooks can invoke MCP tools — `useMcpTool.test.tsx`
- [x] 10. Tool loading, results, and errors are handled — `useMcpTool.test.tsx`; `dashboard.test.tsx` renders all three states
- [x] 11. Host capabilities are detected safely — `useHost.test.tsx`; `mock-only` degrades without `viewState`
- [x] 12. Generated HTML registers as an MCP resource — `endtoend.test.ts`, `basic/tests/lifecycle.test.ts`
- [x] 13. TypeScript server example works — `multi-tool/tests/server.test.ts`, `basic`, `shared-ui`, `dashboard` — all over real stdio
- [x] 14. A server in another language can be written from the manifest alone — §18.2 states the properties; the Python implementation that proved it was removed after the first release
- [x] 15. Text-only fallback supported — `lifecycle.test.ts` asserts the text block; every example tool returns one
- [x] 16. Build output validated — `strategies.test.ts`, `build.test.ts`; `suku build --validate`
- [x] 17. Security requirements documented and tested — `docs/security-review.md`, `vite/tests/security.test.ts`, `mock/tests/security.test.ts`
- [x] 18. Tests cover runtime, React, mock, and build behavior — 481 cases across 36 files, plus 24 browser tests
- [x] 19. `suku dev` renders every entry with mock data, no server running — `tests/browser/dev.spec.ts` — every route rendered in Chromium
- [x] 20. No component code change between mock and real transport — `parity.test.tsx` renders the same component from fixtures and from a real server and compares DOM
- [x] 21. Loading, empty, and error states reachable via scenarios — `mock-only/tests/scenarios.test.tsx`, `dashboard.test.tsx`
- [x] 22. Production output free of mock code and fixture data, test-enforced — `exclusion.test.ts`, `vite/tests/security.test.ts`
- [x] 23. `SUKU_MOCK` in `.env` toggles mocking with no code or config change — `dev.test.ts`, `settings.test.ts`
- [x] 24. A project with no mock config and no mock package builds and runs — `security.test.ts` — builds with the mock package aliased to a nonexistent path, and that alias is proven to bite
- [x] 25. All packages use the `@code4mk-dev/mcp-suku-*` pattern — `verify:exports` checks all five

---

## Open Questions

Resolve these before or during the phase that depends on them.

- [x] ~~**Single-file output**~~ — **resolved:** not single-file. Each tool builds independently into its own directory with its own assets, via one Vite build per entry. `[§8.3]`
- [x] ~~**Asset strategy**~~ — **resolved:** the deployment origin will serve assets with the needed headers, so Strategy A is a supported first-class path. Strategy B remains the default for consumers without an origin. Note the correction in §8.4: the origin's obligation is **CORS**, while the iframe's permission comes from the **resource CSP** Suku emits. `[§8.4]`
- [ ] **Confirm the host allowlist** — even with correct resource CSP and origin CORS, a host may refuse remote origins outright. Test Strategy A against a real target host before committing to it in production. `[§8.4]`
- [x] ~~**Fixture typing**~~ — **resolved, with a correction:** declaration merging works, but a misspelled key is silently inert rather than an error — every example declared `output:` where `SukuToolOutput` reads `result:`, so results were `unknown` and fixtures were unchecked. `AssertToolsTyped` now makes that a compile error, and all four examples use it. Ergonomics across four projects and fourteen tools are fine. `[§13.3]`
- [x] ~~**Bundle size**~~ — **resolved:** measured on the dashboard example at **137 KB gzipped per entry** (472 KB raw), three entries within 1% of each other. Most of it is React; the shared component library is a small fraction, so a shared chunk would save far less than it appears. The number that matters is per entry, not the sum: a host loads one resource at a time, so duplication costs disk and build time, not load time. Budgeted at 200 KB gzipped in `examples/dashboard/tests/size.test.ts`. `[§8.3]`
- [x] ~~**Tool name typing**~~ — **resolved:** `SukuToolMap` declaration merging types the name, input, and result for both `useMcpTool` and `useToolInvocation`. `[§13.3]`
- [x] ~~**SDK surface**~~ — **resolved:** `App` covers every `SukuTransport` method; no workarounds. Note `callServerTool`, not `callTool`. `[§11.4]`
- [x] ~~**Invocation delivery**~~ — **resolved:** identity from `hostContext.toolInfo`, data from four events, and the SDK does not buffer. See ADR 0001. `[§10.4]`
- [x] **Strict tool names** — **confirmed, after building four examples.** A partial map was never awkward in practice: a project that declares any tool tends to declare all of them, because the map sits in one file and adding a line is less work than reasoning about which calls are checked. The typo safety is worth more than the escape hatch, and `shared-ui` — three tools, one UI, dispatching on `invocation.toolName` — is the case most likely to want a loose name and did not.
- [x] **Default tool-map coverage** — **resolved by `AssertToolsTyped` instead.** The isolated typecheck project would have proved the undeclared default compiles; it would not have caught the bug that actually happened, which was a *declared* map silently not matching (`output:` where the type reads `result:`), leaving every result `unknown`. `AssertToolsTyped` turns that into a compile error, is used by every example, and was mutation-tested. The undeclared default is exercised by `examples/mock-only`, which declares no map and builds.
- [x] ~~**Partial tool input and cancellation**~~ — **resolved:** both supported in 2.2.0 (`toolinputpartial`, `toolcancelled`). §10.3's "where supported" hedge can drop.
- [x] **Entry discovery convention** — **resolved: yes, one pattern only.** `src/tools/<entry>/index.tsx` is the only thing discovered. Anything else is listed explicitly in `entries`, as `shared-ui` does for three tools sharing one UI. A second convention would mean two places to look when an entry does not appear, and the explicit map already covers every case the convention does not. Documented in `docs/limitations.md`.
- [x] **Package versioning** — **resolved: lockstep.** All five move together, the `fixed` group in `.changeset/config.json`. They share internals — `vite` generates code importing `core` and `mock` by name, `server` reads a manifest `vite` writes — so independent versions would make every release a compatibility matrix, and a mismatch would surface as an error in generated code the consumer never wrote. Costs an empty bump for an unchanged package. Written up in `docs/decisions/0002-versioning.md`.
