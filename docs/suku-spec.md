# Suku — Technical Specification

**Repository:** `mcp-apps-suku`
**Project:** Suku
**Organization:** code4mk
**npm scope:** `@code4mk`
**Package naming:** `@code4mk-dev/mcp-suku-{package}`
**Category:** React framework for MCP Apps
**Language:** TypeScript
**UI Framework:** React
**Build System:** Vite
**Package Manager:** pnpm
**Status:** Initial architecture and implementation specification

> Changes from the original draft spec:
> 1. The project and all packages are named **Suku** under the `@code4mk` npm scope, using the `@code4mk-dev/mcp-suku-{name}` pattern.
> 2. A first-class **mock layer** is in scope for the MVP, so a frontend developer or agent can design and build UI without a running MCP server and without real tool results.
> 3. The mock layer is **optional and environment-toggled**: `SUKU_MOCK` in a `.env` file decides whether an MCP server is needed, with no change to application code or config. See 13.7.

---

# 1. Project Overview

## 1.1 Purpose

Suku is an open-source React and TypeScript framework for building, developing, bundling, and distributing interactive MCP Apps.

The primary objective is to simplify MCP App development by abstracting protocol integration, UI lifecycle management, host communication, tool invocation, resource packaging, and multi-entry builds.

Developers should focus on building application interfaces rather than implementing MCP Apps infrastructure.

## 1.2 Vision

Provide a developer experience similar to modern React frameworks, specifically designed for MCP Apps.

A developer should be able to:

1. Create an MCP App project.
2. Create multiple independent UI applications.
3. Associate each UI with one or more MCP tools.
4. Reuse components and utilities across applications.
5. Invoke MCP tools from React components.
6. Access host context and capabilities.
7. **Develop the entire UI against mock tool results, with no MCP server and no MCP host.**
8. Develop and preview applications locally.
9. Build independently packaged HTML resources.
10. Integrate the generated resources with any compatible MCP server implementation.

## 1.3 Core Philosophy

**One project. Multiple independent UIs. Shared framework. One build system. Server-optional development.**

Suku must not become an alternative MCP protocol implementation.

It must build on the official `@modelcontextprotocol/ext-apps` SDK and provide a higher-level developer experience.

The mock layer must never leak into production runtime behavior. It is a development-time transport substitution, not a parallel protocol.

---

# 2. Scope

## 2.1 In Scope

- React-based MCP App runtime.
- TypeScript-first API.
- Independent UI entry points.
- Multi-entry Vite build pipeline.
- MCP Apps lifecycle management.
- Tool invocation abstractions.
- Host capability detection.
- Host context and styling integration.
- **Mock transport, mock host, and mock tool result layer for server-free development.**
- **Fixture-based tool result definitions with latency, error, and streaming simulation.**
- **An env-based toggle (`SUKU_MOCK` in `.env`) so mocking is entirely optional per developer, per environment.**
- UI resource generation.
- Resource manifest generation.
- Shared component support.
- Development preview.
- Testing utilities.
- A TypeScript server integration example.
- Documentation and examples.

## 2.2 Out of Scope for Initial MVP

- Building an MCP server implementation from scratch.
- Replacing the official MCP Apps SDK.
- Implementing custom MCP transport protocols for production.
- Building an AI agent framework.
- Implementing authentication providers.
- Building a hosted deployment platform.
- Requiring a specific component library.
- Requiring a specific MCP server language.
- Providing a production MCP server runtime.
- Mock data generation driven by an LLM.
- A visual mock editor UI.

---

# 3. Naming and Package Identity

## 3.1 Naming Rules

| Concept | Value |
| --- | --- |
| Project name | Suku |
| Repository | `mcp-apps-suku` |
| npm scope | `@code4mk` |
| Package pattern | `@code4mk-dev/mcp-suku-{name}` |
| CLI binary | `suku` |
| Config file | `suku.config.ts` |
| Config helper | `defineSukuConfig` |
| Manifest file | `suku-manifest.json` |
| Dev route prefix | `/__suku/` |
| Type prefix | `Suku*` (e.g. `SukuRuntime`) |

The identifiers `chp`, `soku`, and `Soku` must not appear in source, package names, documentation, or generated output.

Unlike the previous spec, the namespace is **not** provisional. `@code4mk` is fixed. Only the `{name}` segment is open.

## 3.2 Published Packages

| Package | Purpose |
| --- | --- |
| `@code4mk-dev/mcp-suku-core` | Framework-independent runtime |
| `@code4mk-dev/mcp-suku-react` | React provider, context, hooks |
| `@code4mk-dev/mcp-suku-vite` | Build system, config, CLI, dev server |
| `@code4mk-dev/mcp-suku-mock` | Mock transport, mock host, fixtures |
| `@code4mk-dev/mcp-suku-server` | Manifest reading, asset inlining, resource registration |
| `@code4mk-dev/mcp-suku-testing` | Test utilities (Phase 5, optional) |

`@code4mk-dev/mcp-suku-server` is a package rather than a snippet in an
example. Section 18.3 notes that every TypeScript consumer needs the
inlining helper, and its `</script>` escaping is security-relevant:
copying half of it from an example is exactly how that escaping gets
dropped, and the resulting failure is a blank page with an empty
console. Its base entry point imports no MCP SDK, so reading a manifest
and building a document needs no server dependency; the registration
helpers live on the `./mcp` subpath.

The manifest is the contract, so a server in another language needs
nothing from this package: 8.4 states the rules its documents must
satisfy, and 18.2 the properties any implementation must hold.

`@code4mk-dev/mcp-suku-mock` is a separate package so it can be a `devDependency` and never reach a production bundle.

---

# 4. Repository Architecture

```text
mcp-apps-suku/
│
├── packages/
│   ├── ui/
│   │   ├── core/              → @code4mk-dev/mcp-suku-core
│   │   │   ├── src/
│   │   │   ├── tests/
│   │   │   └── package.json
│   │   │
│   │   ├── react/             → @code4mk-dev/mcp-suku-react
│   │   │   ├── src/
│   │   │   ├── tests/
│   │   │   └── package.json
│   │   │
│   │   └── mock/              → @code4mk-dev/mcp-suku-mock
│   │       ├── src/
│   │       ├── tests/
│   │       └── package.json
│   │
│   └── vite/                  → @code4mk-dev/mcp-suku-vite
│       ├── src/
│       ├── tests/
│       └── package.json
│
├── examples/
│   ├── basic/
│   ├── multi-tool/
│   ├── shared-ui/
│   ├── dashboard/
│   └── mock-only/             → UI built with no server at all
│
├── docs/
│   ├── spec.md                → superseded
│   └── suku-spec.md           → this document
│
├── scripts/
│
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── turbo.json
├── vitest.config.ts
├── eslint.config.js
├── .gitignore
├── LICENSE
└── README.md
```

## 4.1 Package Responsibilities

### `@code4mk-dev/mcp-suku-core`

Framework-independent runtime.

Responsibilities:

- MCP Apps SDK integration.
- Runtime initialization.
- Application lifecycle.
- Bridge connection management.
- Tool invocation.
- Tool input and result handling.
- Host context.
- Host capability access.
- Event management.
- Error handling.
- Runtime TypeScript contracts.
- **A transport abstraction with exactly two implementations allowed: the official SDK bridge, and an injected transport supplied by the caller.**

Dependencies:

- `@modelcontextprotocol/ext-apps`
- TypeScript

Must not depend on React. Must not depend on `@code4mk-dev/mcp-suku-mock`.

### `@code4mk-dev/mcp-suku-react`

React integration.

Responsibilities:

- React provider.
- React context.
- Hooks.
- Runtime initialization through React lifecycle.
- Runtime cleanup.
- React-friendly tool invocation.
- Host context subscriptions.
- Host capability subscriptions.
- Error and loading state management.
- Accepting an externally supplied runtime (which is how mock mode is wired in).

Dependencies:

- `@code4mk-dev/mcp-suku-core`
- React as a peer dependency.
- React DOM as a peer dependency where required.

Must not depend on `@code4mk-dev/mcp-suku-mock`.

### `@code4mk-dev/mcp-suku-mock`

Development-only mock layer. See section 13.

Responsibilities:

- Mock transport implementing the core transport contract.
- Mock host context, capabilities, and theme.
- Fixture definition and resolution.
- Latency, error, and sequence simulation.
- Mock runtime factory.
- Optional dev-only inspector panel.

Dependencies:

- `@code4mk-dev/mcp-suku-core`
- React as an optional peer dependency (only for the inspector and provider helper).

Must never be imported by production code paths in `core`, `react`, or `vite`.

### `@code4mk-dev/mcp-suku-vite`

Build system and Vite integration.

Responsibilities:

- Multi-entry discovery.
- Entry configuration.
- HTML entry generation.
- Independent application builds.
- Shared dependency handling.
- CSS and asset processing.
- Single-file HTML packaging.
- Resource manifest generation.
- Build validation.
- Development preview support.
- **Dev-mode injection of the mock layer, and guaranteed exclusion of it from production builds.**
- `suku` CLI.

Dependencies:

- Vite.
- TypeScript.
- Suku build utilities.

Must not depend on a particular MCP server implementation.

---

# 5. Core Architecture

```text
MCP HOST  ──────────────────┐
   |                        │
   | MCP protocol           │  (absent in mock mode)
   |                        │
MCP SERVER ─────────────────┘
   |
   | Tools + UI resources
   |
SUKU FRAMEWORK
   |
   ├── @code4mk-dev/mcp-suku-core
   |        │
   |        ├── Bridge transport  (production)
   |        └── Mock transport    (development, from mcp-suku-mock)
   |
   ├── @code4mk-dev/mcp-suku-react
   |
   └── @code4mk-dev/mcp-suku-vite
          |
          ├── UI Entry A
          ├── UI Entry B
          ├── UI Entry C
          └── UI Entry D
```

## 5.1 MCP Host

An MCP-compatible host is responsible for:

- Discovering MCP tools.
- Invoking tools.
- Reading UI resources.
- Rendering UI resources in its supported environment.
- Managing the iframe sandbox.
- Communicating with the application through the MCP Apps protocol.

Suku must not assume that every host implements every optional capability.

## 5.2 MCP Server

The MCP server is responsible for:

- Registering MCP tools.
- Registering UI resources.
- Associating tools with UI resource URIs.
- Executing tool handlers.
- Returning structured results.
- Returning text-only fallback content.
- Enforcing server-side authorization.

Suku must support server implementations written in different languages.

## 5.3 Suku Runtime

The runtime runs independently inside every rendered UI application.

Each UI entry must have its own runtime instance and lifecycle.

Do not share runtime instances between different iframe applications.

The runtime is transport-agnostic. It resolves a transport once, at construction, and never branches on "is this mock" afterwards.

---

# 6. Multi-Tool UI Architecture

A single project must support multiple independent MCP App UIs.

## 6.1 Project Structure

```text
my-mcp-app/
│
├── src/
│   ├── tools/
│   │   ├── projects/
│   │   │   ├── index.tsx
│   │   │   └── mocks.ts          ← optional co-located fixtures
│   │   │
│   │   ├── analytics/
│   │   │   ├── index.tsx
│   │   │   └── mocks.ts
│   │   │
│   │   ├── tickets/
│   │   │   └── index.tsx
│   │   │
│   │   └── customers/
│   │       └── index.tsx
│   │
│   ├── components/
│   │   ├── project-card.tsx
│   │   ├── data-table.tsx
│   │   └── loading-state.tsx
│   │
│   ├── hooks/
│   ├── lib/
│   ├── mocks/                    ← optional central fixtures
│   │   └── index.ts
│   ├── styles/
│   └── types/
│
├── suku.config.ts
├── package.json
├── tsconfig.json
└── vite.config.ts
```

Each directory under `src/tools/` represents an independent UI application when discovered or explicitly registered as an entry.

## 6.2 Independent Entry Points

Every UI application must support:

- Independent React root.
- Independent runtime instance.
- Independent application lifecycle.
- Independent styles.
- Independent state.
- Independent HTML output.
- Independent resource URI.
- Independent mock fixture set.

Shared components, utilities, hooks, types, and fixtures may be imported from common project directories.

## 6.3 Shared UI Support

Do not enforce one UI per tool. Multiple MCP tools must be allowed to reference the same UI resource.

**One tool → One UI**

```text
get_projects → apps/projects/
```

**Multiple tools → One UI**

```text
get_projects ─────┐
                  ├── apps/project-management/
update_project ───┘
```

The resource URI is the identity of the UI application, not necessarily the identity of an MCP tool.

---

# 7. Configuration API

```typescript
import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";

export default defineSukuConfig({
  app: {
    name: "project-management",
  },

  entries: {
    projects: "./src/tools/projects/index.tsx",
    analytics: "./src/tools/analytics/index.tsx",
    tickets: "./src/tools/tickets/index.tsx",
    customers: "./src/tools/customers/index.tsx",
  },

  build: {
    outDir: "dist",

    // "independent" (default) → one directory per tool, with its own assets.
    // "singlefile"            → one self-contained document per tool.
    format: "independent",

    // Absolute base for asset URLs (Strategy A). Omit or null for
    // serve-time inlining (Strategy B, the default). See 8.4.
    assetBaseUrl: null,

    sourcemap: false,
  },

  // Optional. Omit the whole block to never mock.
  // SUKU_MOCK in the environment or a .env file overrides `enabled`.
  mock: {
    enabled: "dev",
    fixtures: "./src/mocks/index.ts",
    latency: [120, 400],
    host: {
      theme: "dark",
      displayMode: "inline",
      capabilities: ["theme", "fullscreen"],
    },
  },
});
```

The `mock` block is optional in full. A project with no `mock` key, and no `SUKU_MOCK` set, behaves exactly like a project built before the mock layer existed.

## 7.1 Configuration Requirements

Support:

- Application name.
- Entry definitions.
- Entry identifiers.
- Output directory.
- Build format and asset strategy.
- Asset base URL.
- Resource URI prefix.
- Source maps.
- Shared dependencies.
- Asset handling.
- Development options.
- Build validation options.
- Mock options (section 13.7).

Support automatic entry discovery as a convenience. Explicit configuration must always be available.

## 7.2 Entry Configuration

Each entry should have a stable identifier, used for:

- Build output naming.
- Manifest identification.
- Development preview routes.
- Resource URI generation.
- Fixture scoping.

Do not automatically derive resource identity from arbitrary file paths when an explicit identifier is provided.

## 7.3 Transport Selection

An application must not choose its own transport. Choosing one in application code would make `SUKU_MOCK=false` a code change, and would put an import of the mock package in a production entry's module graph, where it must never appear.

Suku therefore provides a virtual module, resolved at build time:

```typescript
import { createRuntime, isMock } from "virtual:suku/runtime";

<SukuProvider createRuntime={createRuntime}>
```

The plugin generates its contents from the resolved mock settings:

- Mocking off — it imports `createBridgeRuntime` only. **The production branch does not mention the mock package or any fixture**, so neither can reach the bundle, even as dead code.
- Mocking on — it imports `createMockRuntime` and the discovered fixtures, and honours a `?scenario=` query parameter so a preview link can carry a state.

Requirements:

- The module must be resolvable by type. Ship a `client.d.ts` consumers reference from `tsconfig.json`.
- Importing `@code4mk-dev/mcp-suku-mock` directly from a production entry is a **build error** naming this module as the fix. Silently stubbing it would turn a mistake into an undefined value at runtime, inside a host, where it is hardest to diagnose.
- A statically imported fixture module is a build error for the same reason.
- Both are permitted in a mock build (§15.3).
- **`createRuntime()` must take the same arguments on both branches: none.** The plugin generates the app's identity (`appInfo`) into the module from `name` and the entry id, rather than requiring it from the caller. An earlier draft had the production branch take it as an argument, which meant the call that rendered against mocks threw against a real host — the one failure this seam exists to prevent, moved to the latest possible moment. A caller may still pass an options object to override it; both branches accept one.

### Which flag to branch on

Two values report the same decision, and they are not interchangeable:

| Value | Use it for |
| --- | --- |
| `import.meta.env.SUKU_MOCK` | **Dead-code elimination.** A define, replaced by a literal, so the whole branch is removed |
| `isMock` from `virtual:suku/runtime` | Displaying state at runtime, such as a dev badge |

`isMock` is an ordinary binding and is **not** guaranteed to fold, so a branch guarded by it keeps both sides. Code that must not ship has to be guarded by the define.

### Public directory

Per-entry builds disable Vite's `publicDir`. A file in `public/` is referenced by an absolute root path, which has no base to resolve against inside an inlined document — the same failure §8.4 exists to prevent. Assets must be imported so they are hashed and emitted into the tool's own directory.

---

# 8. Build Pipeline

Each configured entry is built independently and produces its own self-contained application directory.

## 8.1 Build Input

```text
src/tools/
├── projects/index.tsx
├── analytics/index.tsx
├── tickets/index.tsx
└── customers/index.tsx
```

Suku should generate or manage the required HTML entry documents. The consumer should not need to manually create one HTML file for every UI.

## 8.2 Build Output

Each tool gets its own directory with its own assets. Nothing is shared between tools.

```text
dist/
│
├── apps/
│   ├── projects/
│   │   ├── index.html
│   │   └── assets/
│   │       ├── index-a1b2c3.js
│   │       └── index-a1b2c3.css
│   │
│   ├── analytics/
│   │   ├── index.html
│   │   └── assets/
│   │       ├── index-d4e5f6.js
│   │       └── index-d4e5f6.css
│   │
│   ├── tickets/
│   │   ├── index.html
│   │   └── assets/
│   │
│   └── customers/
│       ├── index.html
│       └── assets/
│
└── suku-manifest.json
```

A tool's directory is self-contained: deleting every other directory must leave it working.

## 8.3 Independent Per-Tool Build

**Each entry is built as its own independent application, with its own asset files.** Output is not inlined into a single HTML document.

### Per-entry build orchestration

Run **one Vite build per entry**, each with its own `outDir`, rather than one multi-page build. This is required, not an implementation detail left open:

- It guarantees no shared chunk can be emitted across tools.
- It removes any possibility of cross-entry runtime sharing.
- It makes each tool's output independently inspectable, diffable, and cacheable.
- It lets one tool fail to build without corrupting the others' output.

Implement the orchestration behind the Suku Vite API. The consumer runs one command.

Builds may run in parallel. Per-entry build failures must be reported per entry, and must fail the overall command.

### Requirements

- Every generated UI must be independently loadable.
- Each tool's HTML references only files inside its own directory.
- No shared chunks between tools.
- No dependency on another entry's HTML or assets.
- No accidental runtime sharing between entries.
- Shared source components are compiled into each tool's own bundle, duplicated by design.
- Asset filenames are content-hashed, so a tool can be cached and invalidated on its own.
- No missing CSS or asset references.
- **No mock code, fixtures, or mock-only dependencies in production output.**

### Trade-off, stated plainly

Duplicating shared components into every tool costs bytes. That is the accepted price of independence: a tool is a separately registered MCP resource with its own lifecycle, and a shared chunk would couple tools that the protocol treats as unrelated. Do not add cross-tool chunk splitting to recover those bytes.

## 8.4 Asset Resolution

Per-tool assets introduce a problem that single-file output did not have, and it must be solved explicitly.

**Many MCP hosts render a UI resource inline** — through `srcdoc`, a blob URL, or an equivalent — where a relative path such as `./assets/index-a1b2c3.js` has no base to resolve against and silently fails to load, with no error on the page.

Suku must therefore support two serving strategies, selected by configuration. Neither may be guessed at runtime.

### Strategy A — `assetBaseUrl` (assets served over HTTP)

The consumer declares an absolute base URL at build time. Asset references are rewritten to absolute URLs.

```typescript
build: {
  format: "independent",
  assetBaseUrl: "https://cdn.example.com/my-mcp-app/",
  integrity: true,
}
```

**Three separate controls must all be satisfied.** They are frequently confused, and getting one right while missing another produces the same blank iframe:

| Control | Where it lives | What it does |
| --- | --- | --- |
| **Resource CSP** | The UI resource's own `_meta`, emitted by Suku and registered by the server | Permits the iframe to load `script-src` / `style-src` from the asset origin |
| **CORS** | Response headers **from the asset origin** | Permits a cross-origin ES module or `fetch` to be read. A classic `<script src>` does not need it; a `type="module"` script does |
| **Host domain allowlist** | The host's own policy | Some hosts refuse any remote origin regardless of the other two |

A CSP served by the asset origin controls what *that origin's own pages* may load. It has no effect on whether the iframe may load from it. The iframe's permission comes from the resource CSP that Suku emits; the origin's job is **CORS**.

Requirements:

- Emitted HTML references `https://cdn.example.com/my-mcp-app/projects/assets/index-a1b2c3.js`.
- Suku emits the asset origin into the resource's CSP and connection/resource domain metadata `[§17]`.
- The build fails if `assetBaseUrl` is set and those declarations cannot be emitted, because the failure mode is otherwise silent.
- Emit Subresource Integrity hashes for every remote asset when `integrity: true`. Default it to `true` for Strategy A: the app is loading executable code from a remote origin, and SRI is what keeps a CDN compromise from becoming code execution inside the host.
- Document that the origin must send permissive CORS headers for module scripts, and that some hosts will refuse remote origins outright.

**Deployment ordering is part of the contract.** Assets are content-hashed, so a tool's HTML references exact filenames. Publish assets to the origin **before** registering the HTML that references them, and retain old asset files until no registered resource references them. Reversing that order means a live resource points at files that do not exist yet.

**A remote asset failure must be visible on the page.** If the origin is unreachable, the host's CSP blocks it, or an integrity hash no longer matches, the browser refuses the script and the frame stays blank with nothing to say why. Suku therefore injects a small inline guard into every Strategy A document, ahead of any asset reference, which listens for resource load errors and renders the failing URL in an alert over the page. Resource errors do not bubble, so the listener must be registered in the capture phase; it must be inline, because by definition nothing else has loaded. The guard is not emitted for Strategy B, which has nothing to fetch.

Document Strategy B as the fallback and make the switch a one-line config change.

**An emitted asset is unreachable under Strategy B.** The served
document is a self-contained string with no directory behind it, so only
the HTML's own scripts and styles travel with it. A font or image that
exceeds `assetsInlineLimit` is written as its own file and referenced by
a `url(...)` inside the CSS, which then resolves against nothing: the
stylesheet loads, the rule applies, the fetch fails, and the browser
falls back. Nothing is logged. The build therefore warns, naming every
file it emitted that nothing will load and the two ways out — raise
`build.assetsInlineLimit`, or set `assetBaseUrl` and serve them. The
warning does not apply to Strategy A, where those files are reachable.

**A UI that captures must ask.** The resource `_meta.ui.permissions`
carries the sandbox features the UI requests — `camera`, `microphone`,
`geolocation`, `clipboardWrite` — each mapping to a Permissions-Policy
feature the host MAY grant via the iframe's `allow` attribute. Playing
audio or video needs none of them; capture and clipboard writes do.
Suku rejects a name the spec does not define, because a host silently
ignores one it does not recognise, which makes a typo free at build time
and fatal at runtime. A UI must feature-detect regardless: asking is not
getting, and the user may still refuse.

**A multi-file build cannot be opened from a `file://` path.** A browser refuses a module script fetched from a `file://` origin, so a multi-file build opened directly from disk renders nothing. This is a property of browsers, not of the build: serve it over HTTP, or use an inlined document. It is the plainest demonstration of why serve-time inlining is the default.

### Strategy B — serve-time inlining (default)

The build emits separate files. The **server** inlines them when it reads the resource, producing a self-contained document at serve time.

This keeps the build independent per tool — separate, inspectable, debuggable files — while still handing the host a document that loads anywhere.

Requirements:

- The manifest lists every asset per entry, so a server can resolve them without scanning the directory `[§9]`.
- Ship an inlining helper in both reference server integrations `[§18]`.
- The helper must be deterministic and must not rewrite application code beyond substituting asset references.
- Inlining happens on read, not on build. The build artifact stays per-tool.

### Default

Strategy B, because it works on the broadest set of hosts without CSP configuration. Strategy A is for consumers who have a CDN and want cacheable assets.

`suku build --validate` must report which strategy an output is configured for, and fail if the configuration is incomplete for that strategy.

## 8.5 Mock Exclusion Guarantee

When mocking resolves to off — the normal case for `suku build`, see 13.7 — the plugin must:

1. Resolve `@code4mk-dev/mcp-suku-mock` to an empty module, or fail the build if it is reachable from a production entry.
2. Define `import.meta.env.SUKU_MOCK` as `false` so dead-code elimination removes mock branches.
3. Exclude fixture modules from the module graph.
4. Emit a build error, not a warning, if a fixture file is statically imported from a production entry.
5. Inject no `.env` value other than the documented `SUKU_*` keys.

Two build tests must assert that no fixture string literal, and no unrelated `.env` value, appears in **any emitted file** — HTML, JavaScript, or CSS. With per-tool output the check must walk the whole `dist` tree, not just the HTML documents.

A build with `SUKU_MOCK=true` is the deliberate static mock deploy of 15.3, not a production artifact, and is marked as such.

## 8.6 Optional Single-File Format

A `format: "singlefile"` option may inline each tool's assets into its HTML at build time, producing one document per tool.

This is **not** the default. It exists for consumers who want a build-time artifact that needs no serving logic at all. It is the same output Strategy B produces at serve time, moved earlier.

Per-tool independence is unchanged by this option: one document per tool, never one document for the whole app.

---

# 9. Resource Manifest

With per-tool output the manifest is load-bearing: it is how a server finds the assets it must serve or inline, without scanning directories.

```json
{
  "version": 1,
  "app": "project-management",
  "format": "independent",
  "assetBaseUrl": null,
  "entries": {
    "projects": {
      "dir": "apps/projects",
      "file": "apps/projects/index.html",
      "resourceUri": "ui://project-management/projects",
      "assets": [
        { "path": "apps/projects/assets/index-a1b2c3.js",  "type": "script" },
        { "path": "apps/projects/assets/index-a1b2c3.css", "type": "style"  }
      ]
    },
    "analytics": {
      "dir": "apps/analytics",
      "file": "apps/analytics/index.html",
      "resourceUri": "ui://project-management/analytics",
      "assets": [
        { "path": "apps/analytics/assets/index-d4e5f6.js",  "type": "script" },
        { "path": "apps/analytics/assets/index-d4e5f6.css", "type": "style"  }
      ]
    },
    "tickets": {
      "dir": "apps/tickets",
      "file": "apps/tickets/index.html",
      "resourceUri": "ui://project-management/tickets",
      "assets": []
    },
    "customers": {
      "dir": "apps/customers",
      "file": "apps/customers/index.html",
      "resourceUri": "ui://project-management/customers",
      "assets": []
    }
  }
}
```

`version` is `1`. Nothing has shipped, so the schema starts at 1 and increments only on a real breaking change after release.

`format` is `"independent"` or `"singlefile"`. `assetBaseUrl` is the configured absolute base, or `null` under Strategy B `[§8.4]`. Under Strategy A each asset also carries its `integrity` hash.

## 9.1 Manifest Requirements

The manifest must:

- Use a versioned schema.
- Include application identity.
- Include every generated entry.
- Include each entry's directory and HTML path.
- **Include every asset file an entry needs, with its type.**
- Include the build format and asset strategy.
- Include resource URIs.
- Use paths relative to the manifest, never machine-specific absolutes.
- Be deterministic across identical builds, including asset ordering.
- Support validation.
- Be consumable by different server implementations.
- Contain no mock metadata.

Asset order must match load order, so a server inlining them produces a working document without reparsing the HTML.

A server must be able to serve or inline an entry using the manifest alone.

Use a versioned TypeScript manifest interface. The manifest is a build artifact, not an MCP protocol implementation.

---

# 10. MCP Apps Resource Mapping

Suku follows the official MCP Apps two-part registration model.

1. Register a tool.
2. Register its associated UI resource.

The tool references the resource using `_meta.ui.resourceUri`.

```typescript
{
  name: "get_projects",
  _meta: {
    ui: {
      resourceUri: "ui://project-management/projects"
    }
  }
}
```

The server separately registers the corresponding resource.

Use the official SDK helpers:

- `registerAppTool`
- `registerAppResource`
- `RESOURCE_MIME_TYPE`

Do not implement alternative registration semantics.

## 10.1 Tool-to-UI Mapping

A single resource may be referenced by multiple tools. Suku must not require a one-to-one relationship.

## 10.2 Tool Visibility

Respect official MCP Apps visibility metadata:

- `model`
- `app`

Provide examples for model-visible tools, app-only tools, and tools shared between the model and application.

Do not invent additional protocol visibility values.

## 10.3 Tool Result Handling

Support:

- Text content.
- Structured content.
- Error results.
- Tool input.
- Partial tool input where supported.
- Tool result updates.
- Tool cancellation where supported.

Always retain meaningful text-only tool output for clients that cannot render the UI.

## 10.4 Invocation Context

**A UI resource is rendered in response to a tool call, and the result of that call is the UI's initial data.** This is the normal path. An app that mounts and then calls a tool to fetch what it was already given is doing a redundant round trip and will flash an empty state first.

The runtime must therefore expose the invocation that caused the render:

- The **name** of the tool that was called.
- Its **input arguments**.
- Its **result**, structured content included.
- Updates, when the host sends a revised result for the same invocation.

### Why this is required, not optional

§10.1 allows several tools to share one UI resource. Without the invoking tool's name, a shared UI cannot tell which tool produced its data. Example 3 — `get_project`, `update_project`, and `delete_project` behind one resource `[§19]` — is unbuildable without it.

It is also what separates the two kinds of data flow, which must not be conflated:

| | Source | Hook |
| --- | --- | --- |
| **Initial data** | The host, from the tool call that triggered the render | `useToolInvocation()` `[§12.2]` |
| **Follow-up data** | The app, calling a tool itself | `useMcpTool()` `[§12.2]` |

A UI may have no invocation context — a standalone preview, or a host that renders a resource without one. Treat it as absent, not as an error, and render a sensible default state.

### How the SDK actually delivers this

Verified against `@modelcontextprotocol/ext-apps@2.2.0`. **The invocation is assembled from two different places, not one.**

| Piece | Source | Timing |
| --- | --- | --- |
| Tool **name**, schema, full `Tool` | `app.getHostContext().toolInfo.tool` | Synchronous, after `connect()` |
| JSON-RPC request id | `app.getHostContext().toolInfo.id` | Same |
| **Arguments** | `toolinput` event → `params.arguments` | Async notification |
| Streaming arguments | `toolinputpartial` event | Async, may repeat |
| **Result** | `toolresult` event → `params` is a `CallToolResult` | Async notification |
| Cancellation | `toolcancelled` event → `params.reason` | Async |

Three consequences, each of which the implementation must honour:

**1. The tool name is not in the notification.** `McpUiToolInputNotification.params` carries only `arguments`. Identity comes from `hostContext.toolInfo`. Any design that expects a name on the notification is wrong.

**2. `toolInfo` is optional, and its absence is meaningful.** It is absent for `global` and `thread` entrypoints, where the view was opened directly rather than by a tool call. This is exactly the `null` invocation case above — it is a normal state, not an error.

**3. The SDK does not buffer events.** `EventDispatcher` is plain fan-out: it dispatches to the handler and to a snapshot of listeners, with no replay for listeners added later. A notification that arrives before a listener is attached **is lost**.

### The buffering requirement

Because of point 3, the runtime **must register its `toolinput`, `toolinputpartial`, `toolresult`, and `toolcancelled` listeners before calling `app.connect()`**, and hold the latest value itself.

This is not an optimisation. `connect()` performs the initialize handshake and sends `initialized`; the host may send tool notifications immediately afterwards. A React component that subscribes in an effect, after connection, races the host and loses — intermittently, and more often on a fast host or a slow render.

**The runtime is the buffer the SDK does not provide.** That is what makes `getInvocation()` a synchronous accessor rather than a subscription: a component mounting at any later point still sees the data.

A test must cover the race directly: dispatch `toolresult` before any React component mounts, then assert the component renders the result.

### Relationship to the official React package

`@modelcontextprotocol/ext-apps/react` provides `useApp`, `useAutoResize`, `useDocumentTheme`, `useHostStyleVariables`, `useHostFonts`, and `useViewState`. **It has no hook for tool input or tool result.**

So `useToolInvocation()` is not a re-wrapping of existing SDK ergonomics; it covers a genuine gap, and the buffering above is the substance of it. Do not duplicate the hooks the SDK already ships — wrap or re-export those instead `[§12.2]`.

---

# 11. Suku Core Runtime

Package: `@code4mk-dev/mcp-suku-core`

## 11.1 Runtime Responsibilities

The runtime must:

1. Initialize the official MCP Apps SDK, or use an injected transport.
2. Establish host communication.
3. Track connection state.
4. Expose application lifecycle.
5. Handle tool invocation.
6. Handle tool input and results.
7. Handle host context.
8. Handle capabilities.
9. Handle relevant host events.
10. Dispose listeners and resources safely.

## 11.2 Runtime State

```typescript
type SukuRuntimeStatus =
  | "uninitialized"
  | "initializing"
  | "connecting"
  | "ready"
  | "error"
  | "disposing"
  | "disposed";
```

## 11.3 Runtime Interface

```typescript
interface SukuRuntime {
  readonly status: SukuRuntimeStatus;

  initialize(): Promise<void>;

  getApp(): unknown;

  getHostContext(): unknown;

  getCapabilities(): unknown;

  /** The tool call that caused this UI to render, if any. [§10.4] */
  getInvocation(): SukuInvocation | null;

  callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown>;

  subscribe(
    event: string,
    handler: (...args: unknown[]) => void
  ): () => void;

  dispose(): Promise<void>;
}
```

This is a conceptual interface. Implement exact types using the installed official SDK.

Do not use `unknown` in public APIs when concrete SDK types are available. Avoid broad `any` types.

## 11.4 Transport Contract

The runtime depends on a transport, not on the SDK bridge directly.

```typescript
interface SukuInvocation {
  /** From hostContext.toolInfo.tool — the full Tool definition. */
  readonly tool: Tool;
  /** Convenience alias for tool.name. */
  readonly toolName: string;
  /** JSON-RPC id of the originating tools/call request. */
  readonly requestId: RequestId | undefined;
  /** From the toolinput notification. */
  readonly input: Record<string, unknown> | undefined;
  /** From toolinputpartial, while arguments are still streaming. */
  readonly partialInput: Record<string, unknown> | undefined;
  /** From the toolresult notification. */
  readonly result: CallToolResult | null;
  /** Set by toolcancelled. */
  readonly cancelled: { reason?: string } | null;
}

interface SukuTransport {
  readonly kind: "bridge" | "custom";

  connect(): Promise<void>;

  getInvocation(): SukuInvocation | null;

  callTool(
    name: string,
    args: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<SukuToolResult>;

  getHostContext(): SukuHostContext;

  getCapabilities(): SukuHostCapabilities;

  on(event: SukuEventName, handler: SukuEventHandler): () => void;

  close(): Promise<void>;
}

function createSukuRuntime(options?: {
  transport?: SukuTransport;
}): SukuRuntime;
```

If no transport is supplied, the runtime constructs the official SDK bridge transport. This single seam is what makes server-free development possible without any mock-specific code inside the runtime.

`@code4mk-dev/mcp-suku-core` ships the interface and the bridge implementation only.

## 11.5 Runtime Constraints

- One runtime per UI entry instance.
- Prevent accidental duplicate initialization.
- Ensure proper cleanup.
- Preserve official SDK error behavior where possible.
- Avoid custom `postMessage` implementations in the production transport.
- Avoid global mutable runtime state.
- Support deterministic testing.
- The runtime must not know whether its transport is real or mock.

---

# 12. React Integration

Package: `@code4mk-dev/mcp-suku-react`

## 12.1 Provider

```tsx
import { SukuProvider } from "@code4mk-dev/mcp-suku-react";

export function App() {
  return (
    <SukuProvider>
      <Dashboard />
    </SukuProvider>
  );
}
```

Provider responsibilities:

- Create or receive a runtime instance.
- Initialize the runtime.
- Provide runtime context.
- Expose connection status.
- Handle cleanup.
- Prevent duplicate runtime creation.

The provider accepts an optional `runtime` prop. Supplying a mock runtime is the supported way to render a UI without a host.

```tsx
<SukuProvider runtime={customRuntime}>
```

## 12.2 Hooks

### `useSuku()`

Access the main Suku context.

### `useMcpApp()`

Access application and host state.

### `useToolInvocation()`

Access the tool call that caused this UI to render `[§10.4]`. **This is where a UI's initial data comes from.**

```typescript
const invocation = useToolInvocation();

if (!invocation) return <StandaloneEmptyState />;

switch (invocation.toolName) {
  case "get_project":    return <ProjectView    data={invocation.result} />;
  case "update_project": return <ProjectUpdated data={invocation.result} />;
  case "delete_project": return <ProjectDeleted input={invocation.input} />;
}
```

Requirements:

- Returns `null` when there is no invocation context, rather than throwing.
- Re-renders when the host sends an updated result for the same invocation.
- Narrowing on `toolName` is how a shared UI resource serves several tools `[§10.1]`.
- Typed against the project's tool map where available `[§13.3]`.

Convenience hooks `useToolInput()` and `useToolResult()` may wrap it. They must not become a second source of truth.

**Do not fetch initial data with `useMcpTool` in an effect.** The data is already present; doing so adds a round trip and an avoidable empty-state flash.

### `useMcpTool(name)`

Invoke a tool **from the app**, for follow-up actions — a refresh, a mutation, a search. Not for the data the UI was rendered with.

```typescript
const {
  call,
  data,
  loading,
  error,
  reset,
} = useMcpTool("get_projects");

const result = await call({
  status: "active",
});
```

Requirements:

- Typed arguments where schemas are available.
- Loading state.
- Result state.
- Error state.
- Reset support.
- Concurrent invocation safety.
- Request cleanup.
- Access to the original MCP result.

The hook behaves identically against the bridge transport and the mock transport. Component code contains no mock-awareness.

### `useHostContext()`

Access current host context.

### `useHostCapabilities()`

Access available host capabilities.

### `useHostStyles()`

Access host styling integration.

### `useMcpEvents()`

Subscribe to relevant MCP App events.

### `useMcpResource()`

Access resource functionality supported by the official SDK.

## 12.3 React Requirements

- React must be a peer dependency.
- Avoid duplicate React installations.
- Support current stable React versions.
- Follow React hook rules.
- Avoid initialization during render.
- Use effects and appropriate lifecycle handling.
- Prevent stale subscriptions.
- Clean up on unmount.
- Support React Strict Mode.

---

# 13. Mock Layer

Package: `@code4mk-dev/mcp-suku-mock`

This section is the main addition over `docs/spec.md`.

## 13.1 Goal

A frontend developer or a UI-focused agent must be able to:

1. Clone a Suku project.
2. Run one command.
3. See every UI entry in a browser, populated with realistic data.
4. Iterate on layout, states, and styling.

With no MCP server, no MCP host, no network, and no protocol knowledge.

## 13.2 Design Principles

1. **Substitute the transport, not the runtime.** The mock layer implements `SukuTransport`. Nothing above it changes.
2. **Component code is mock-blind.** A component written against mocks works unmodified in production. No `if (isMock)` in application code.
3. **Fixtures are typed.** A fixture is checked against the tool's declared result type, so a mock that drifts from the real contract is a type error.
4. **Realism is configurable.** Latency, failures, and empty results must be easy to produce, because loading and error states are the states that get skipped otherwise.
5. **Zero production footprint.** Mock code is a `devDependency`, excluded from production builds, and enforced by a build test.
6. **No fake protocol.** The mock transport does not simulate `postMessage`, framing, or wire format. It resolves calls in-process.

## 13.3 Fixture Definition

### Where fixture types come from

Tool schemas live on the server, often in another language. The project therefore declares its own tool map once, and both fixtures and components are typed from it. This is the single source of truth for tool names, arguments, and results.

```typescript
// src/types/tools.ts
import type { Project, Analytics } from "./domain";

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_projects: {
      input:  { status?: "active" | "archived" };
      result: { projects: Project[] };
    };
    get_analytics: {
      input:  { range: "7d" | "30d" };
      result: Analytics;
    };
  }
}
```

Declaration merging on an interface the core package exports. Consequences, all of them wanted:

- `useMcpTool("get_projects")` type-checks the tool name, its arguments, and its result `[§12.2]`.
- `useToolInvocation()` narrows on `toolName` to the right result type `[§10.4]`.
- A fixture whose shape drifts from the declared result is a **type error**, which is what design principle 3 promises.
- A project that declares no map still works; everything degrades to the permissive types.

The map is hand-written for the MVP. Generating it from a server schema is a reasonable post-1.0 addition and must not change the consumer-facing shape.

### Fixtures

```typescript
// src/mocks/index.ts
import { defineMocks } from "@code4mk-dev/mcp-suku-mock";
import "../types/tools";

export default defineMocks({
  // The invocation a UI is rendered with. [§10.4]
  // Without this, mock mode cannot reproduce the normal production path.
  invocation: {
    toolName: "get_projects",
    input: { status: "active" },
  },

  tools: {
    get_projects: {
      structuredContent: {
        projects: [
          { id: "p1", name: "Apollo",  status: "active",   owner: "mk" },
          { id: "p2", name: "Borealis", status: "archived", owner: "sa" },
        ],
      },
      content: [
        { type: "text", text: "2 projects found." },
      ],
    },

    get_analytics: {
      latency: 800,
      structuredContent: {
        visitors: 12_430,
        conversion: 0.031,
        series: [/* ... */],
      },
    },

    create_ticket: {
      isError: true,
      content: [
        { type: "text", text: "Ticket service unavailable." },
      ],
    },
  },
});
```

### Invocation resolution

- `invocation.result` defaults to the fixture registered for `invocation.toolName`, so the initial data and a later explicit call agree by construction.
- An explicit `result` on the invocation overrides that, for testing a stale-or-diverging case deliberately.
- Scoped fixtures may set their own `invocation`, which is how each entry mocks the tool that renders it `[§13.9]`.
- A scenario may override `invocation`, including setting it to `null` to exercise the no-context path `[§13.5]`.
- Omitting `invocation` entirely yields `null` — the standalone-preview case `[§10.4]`.
- A shared-UI entry must be able to switch `invocation.toolName` from the inspector, so all of a shared resource's tools are reachable without editing fixtures `[§13.11]`.

## 13.4 Dynamic Fixtures

A fixture may be a function of the tool arguments. This is how search, filtering, and pagination get exercised.

```typescript
export default defineMocks({
  tools: {
    search_customers: ({ query, page = 1 }) => {
      const matches = ALL_CUSTOMERS.filter((c) =>
        c.name.toLowerCase().includes(String(query ?? "").toLowerCase())
      );

      return {
        latency: 250,
        structuredContent: {
          customers: matches.slice((page - 1) * 20, page * 20),
          total: matches.length,
        },
      };
    },
  },
});
```

A fixture function may be `async`. It may also return a different result on each call, which is how a developer exercises a retry path.

## 13.5 Scenarios

A scenario is a named override set. It lets a developer flip the whole app into a state without editing fixtures.

A scenario mirrors the top-level shape: tool fixtures under `tools`, plus optional `invocation` and `host`. Tool names must not sit at the top level of a scenario alongside those keys. A project is free to have a tool named `host` or `invocation`, and a shorthand that mixes tool names with reserved keys would silently misread it — the collision is unresolvable at runtime and untypeable when `SukuToolMap` is undeclared, since the tool map then widens to a string index signature.

```typescript
export default defineMocks({
  tools: { /* default happy path */ },

  scenarios: {
    empty: {
      tools: { get_projects: { structuredContent: { projects: [] } } },
    },

    slow: {
      tools: { "*": { latency: 3000 } },
    },

    failing: {
      tools: {
        "*": { isError: true, content: [{ type: "text", text: "Upstream error." }] },
      },
    },

    loading: {
      tools: { "*": { latency: "never" } },
    },

    // A scenario may also replace the invocation and the host.
    standalone: { invocation: null },
    light: { host: { theme: "light" } },
  },
});
```

`"*"` applies to every tool and is merged **underneath** a tool-specific entry, so a broad `{ latency: 3000 }` slows everything without erasing any tool's own data. An entry that sets `invocation: null` is distinct from one that omits `invocation`: the first clears the invocation, exercising the standalone path, and the second inherits the default.

Scenario selection, in order of precedence:

1. The `?scenario=` query parameter on the dev preview URL.
2. The `--scenario` CLI flag.
3. The `SUKU_SCENARIO` environment variable, including from `.env` files.
4. `mock.scenario` in `suku.config.ts`.
5. The default fixture set.

See 13.7 for the full environment-variable contract.

`"*"` applies to every tool and is merged under a tool-specific entry.

## 13.6 Mock Host Context

Host context, capabilities, and theme are mockable, so capability-degradation paths are testable without three different hosts.

```typescript
export default defineMocks({
  host: {
    theme: "dark",
    displayMode: "inline",
    locale: "en-US",
    capabilities: ["theme", "fullscreen"],
    styles: {
      "--host-font-family": "Inter, sans-serif",
      "--host-accent": "#4f46e5",
    },
    safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
  },

  tools: { /* ... */ },
});
```

Requirements:

- A capability absent from `capabilities` must behave exactly as it does on a real host that lacks it: `useHostCapabilities()` reports it missing, and calling it rejects with the same error shape.
- Theme and display mode must be switchable at runtime from the dev toolbar, emitting the same host-context-change event a real host emits.
- The default mock host declares a deliberately **minimal** capability set, so developers hit degradation paths by default rather than by accident.

## 13.7 Enabling and Disabling

The mock layer is **optional and off-switchable without touching code or config**. The primary toggle is an environment variable, so one developer can work against fixtures while another on the same checkout works against a real server.

### Environment variables

Read from the process environment and from `.env` files.

| Variable | Values | Meaning |
| --- | --- | --- |
| `SUKU_MOCK` | `1`, `true`, `on` / `0`, `false`, `off` | Use the mock transport, or the real bridge |
| `SUKU_SCENARIO` | scenario name | Active scenario |
| `SUKU_MOCK_LATENCY` | `0`, `500`, `120-400` | Override latency, in ms; a hyphen form is a random range |
| `SUKU_MOCK_ERROR_RATE` | `0`–`1` | Random failure rate |
| `SUKU_MOCK_INSPECTOR` | boolean | Show the dev inspector |
| `SUKU_MOCK_STRICT` | boolean | Reject calls to unfixtured tools |

`.env` example:

```bash
# .env.local — not committed
SUKU_MOCK=true
SUKU_SCENARIO=default
SUKU_MOCK_LATENCY=120-400
```

Turning mocks off is one line:

```bash
SUKU_MOCK=false
```

### File loading

Use Vite's `loadEnv` with the `SUKU_` prefix, so the standard cascade applies, later entries winning:

```text
.env
.env.local
.env.{mode}
.env.{mode}.local
```

A `VITE_` prefix is **not** required. The Suku plugin reads `SUKU_*` itself and injects the resolved values through `define`.

Ship a committed `.env.example` documenting every variable. Add `.env.local` to `.gitignore` in the project template.

### Resolution precedence

Highest first:

1. CLI flag — `suku dev --no-mock`, `suku dev --scenario empty`.
2. `process.env`, including values loaded from `.env` files.
3. `mock.enabled` and related keys in `suku.config.ts`.
4. The built-in default: mock on in `suku dev`, off in `suku build`.

So the config file sets the team default and `.env.local` is the per-developer override. Neither requires an application code change.

The resolved value must be reported at startup, with its source, because a mock that is silently on is a bad debugging hour:

```text
Transport: mock (SUKU_MOCK from .env.local)
Transport: bridge (--no-mock)
```

### Injection and secret safety

The plugin defines exactly these, as literals, for dead-code elimination:

```typescript
import.meta.env.SUKU_MOCK        // boolean
import.meta.env.SUKU_SCENARIO    // string | undefined
```

Only the `SUKU_*` keys named in the table above are injected. The plugin must never spread the full environment into `define` or into the bundle — `.env` files routinely hold API keys, and a single-file HTML artifact is readable by anyone who can read the resource. A test must assert that an unrelated variable present in `.env` does not appear in build output.

When `SUKU_MOCK` is unset and `mock` is absent from `suku.config.ts`, the project still builds and runs; mocking is simply off and the bridge transport is used. The mock package being uninstalled entirely must also be a supported state.

## 13.8 Configuration

```typescript
mock: {
  // "dev"  → mock in `suku dev`, bridge in build. Default.
  // true   → always mock. For a standalone static preview deploy.
  // false  → never mock.
  // Overridden by SUKU_MOCK; see 13.7.
  enabled: "dev",

  // Fixture module path, or a per-entry map.
  fixtures: "./src/mocks/index.ts",

  // Or scoped per entry:
  // fixtures: {
  //   projects: "./src/tools/projects/mocks.ts",
  //   analytics: "./src/tools/analytics/mocks.ts",
  // },

  // Default simulated latency. A tuple is a random range in ms.
  latency: [120, 400],

  // Random failure rate, 0–1. Default 0.
  errorRate: 0,

  // Active scenario name.
  scenario: undefined,

  // Default mock host context.
  host: { /* see 13.6 */ },

  // Dev-only floating inspector panel. Default true in `suku dev`.
  inspector: true,

  // Reject calls to tools with no fixture. Default true.
  // When false, an unfixtured tool resolves to an empty result with a console warning.
  strict: true,
}
```

## 13.9 Fixture Discovery

If `mock.fixtures` is not set, resolve in this order:

1. `src/tools/{entry}/mocks.ts` — fixtures scoped to one entry.
2. `src/mocks/{entry}.ts`.
3. `src/mocks/index.ts` — shared across all entries.

Entry-scoped fixtures merge over shared fixtures, per tool name. Setting `mock.fixtures` disables discovery entirely, so a project that wants both must leave it unset. A configured path that does not exist is a configuration error naming the path, not a silently empty fixture set.

### In development

A build runs one bundle per entry, so each gets its own fixtures at build time. The dev server runs **one** module graph for every entry, so the generated module carries every entry's fixtures and selects by preview route.

This matters because the invocation is part of the fixture set. Without per-route selection, every preview but one opens with another tool's invocation and renders an empty state — the UI looks broken when only the preview is wrong. Each entry should therefore declare the invocation that would have opened it, in `src/tools/{entry}/mocks.ts`.

## 13.10 Programmatic API

For tests, Storybook, and standalone React trees.

```typescript
import { createMockRuntime, defineMocks } from "@code4mk-dev/mcp-suku-mock";

const runtime = createMockRuntime({
  mocks: defineMocks({ /* ... */ }),
  scenario: "empty",
  latency: 0,
});
```

```tsx
import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";

<MockSukuProvider mocks={mocks} scenario="slow">
  <Dashboard />
</MockSukuProvider>
```

`MockSukuProvider` is a thin wrapper over `SukuProvider` with a mock runtime. It exists so a test or story never constructs a runtime by hand.

The mock runtime also exposes assertion helpers:

```typescript
runtime.calls();                  // recorded tool calls, in order
runtime.calls("get_projects");    // filtered
runtime.reset();                  // clear recorded calls and state
runtime.setScenario("failing");   // switch at runtime
runtime.emitHostContext({ theme: "light" });
```

## 13.11 Dev Inspector

A dev-only floating panel, rendered outside the application root, never part of the build.

It must show:

- Connection status and active transport (`mock`).
- Active scenario, with a switcher.
- Tool call log: name, arguments, result, duration, error.
- Replay of a logged call.
- Host context editor: theme, display mode, capabilities, locale.
- Latency override slider.
- A "force next call to fail" toggle.

The inspector must not capture keyboard focus by default and must be collapsible, because it sits over the UI being designed. Label it rather than giving it a `dialog` role: a dialog is announced as taking over, and this does not.

Render it into a **shadow root**, so the application's CSS cannot restyle it and its own CSS cannot leak into the UI under design.

**Mounting must be idempotent per document.** React's Strict Mode runs effects twice in development, and the dev runtime is created per mount, so a plain append leaves two panels stacked — the second watching a runtime the UI is no longer using, showing calls that are not being made. A second mount replaces the first.

## 13.12 Dev Output

```text
SUKU v0.1.0

MCP App Development Server
Transport: mock  ← SUKU_MOCK from .env.local
         4 fixture sets, scenario: default

Local: http://localhost:5173

Applications:

  projects
  http://localhost:5173/__suku/projects

  analytics
  http://localhost:5173/__suku/analytics

  tickets
  http://localhost:5173/__suku/tickets

  customers
  http://localhost:5173/__suku/customers

Scenarios: default, empty, slow, failing, loading
Append ?scenario=<name> to any URL.

Run with SUKU_MOCK=false, or `suku dev --no-mock`, to use a real server.

Watching for changes...
```

## 13.13 Constraints

1. The mock layer must not be imported by `core`, `react`, or `vite` production code.
2. The mock transport must satisfy the same `SukuTransport` type as the bridge transport, with no additional public surface the runtime consumes.
3. Mock errors must use the same error type as real tool errors.
4. Mock results must pass the same result validation as real results.
5. Fixture type parameters must come from the project's own types. The mock package must not define a shadow result schema.
6. Setting `SUKU_MOCK=false`, or removing the `mock` config block, must require no application code changes and must leave a working app on the real bridge.
7. The project must build and run with `@code4mk-dev/mcp-suku-mock` not installed at all.
8. Only the documented `SUKU_*` keys reach the bundle. Other `.env` values must never be injected.
9. A UI that works against mocks and breaks against a real server is a contract bug worth surfacing — so fixture validation must be strict by default.

### 13.13.1 Shared result validation

Constraint 4 is enforced by one function, `validateToolResult` in
`core`, called by both transports. It is not two checks that agree by
inspection; it is the same code on both paths. If it were duplicated,
the copies would drift, and the drift would only show up against a live
server.

It is deliberately narrower than the full MCP schema. It rejects what is
definitely malformed — a result that is not an object, a non-array
`content`, a content block with no `type` string, a text block with no
`text`, a `structuredContent` that is not a plain object, a non-boolean
`isError` — and allows everything else, including content block types it
has never heard of and a result with `structuredContent` and no
`content`. **A check stricter than the protocol is worse than no check**:
it rejects working servers, and the failure appears in production
against a server that was correct all along.

The two paths differ in exactly one place, documented in
`packages/ui/mock/tests/parity.test.tsx`: the mock normalises a
fixture's `isError` to a real boolean before validating, because
`SukuFixture["isError"]` is typed `boolean` and a non-boolean there is
already a compile error. A server is not typed by this project, so the
bridge checks it at runtime.

A `SukuError` raised by this check passes through the bridge's error
handling unwrapped. Re-wrapping it would replace "returned a content
block at index 0 with no type string" with "Tool x failed", which is how
a precise error becomes a debugging session.

---

# 14. Host Integration

Suku must support optional host capabilities without assuming universal availability.

Potential capabilities include:

- Theme information.
- Display modes.
- Fullscreen requests.
- Host context updates.
- Host notifications.
- Host styling variables.
- Host fonts.
- Safe area information.
- Model context updates.
- Sending messages to the host.

Expose framework-friendly APIs but preserve the official SDK's capability model.

The application must gracefully degrade when an optional capability is missing.

Never assume that ChatGPT, Claude Desktop, or another MCP host implements identical optional functionality. The mock host's minimal default capability set exists to make that assumption fail early, during development.

---

# 15. Development Experience

## 15.1 Commands

```bash
suku create <dir>             # scaffold a project from a template
suku create --list            # list the templates
suku dev                      # dev server; mock on unless .env or config says otherwise
suku dev --mock               # force the mock transport
suku dev --no-mock            # force the real bridge
suku dev --scenario empty     # start in a scenario
suku build                    # production build, mock excluded
suku build --validate         # build and run output validation
suku preview                  # serve the built output
suku entries                  # list entries, URIs, fixture coverage
suku mock check               # validate fixtures against tool types
suku mock status              # print the resolved mock settings and where each came from
```

`--mock` and `--no-mock` sit above `SUKU_MOCK`; see the precedence list in 13.7.

### The `suku` command

`suku` ships in its own package, `@code4mk-dev/suku-cli`, meant to be
installed globally. It has to be: `suku create` runs before a project
exists, so it cannot come from a project's own dependencies.

It implements `create` and nothing else. `dev`, `build`, `preview`,
`entries` and `mock` are resolved from the project's installed
`@code4mk-dev/mcp-suku-vite` and handed to its `run()`. A global CLI
carrying its own copy of the build system would decide how every project
on the machine builds, and upgrading the CLI would quietly change the
output of a project that pinned a version deliberately. The CLI is a
launcher; the project owns its build.

A global install is therefore optional. `pnpm dev` inside a project runs
the project's own copy through the bin that package also provides.

### `suku create`

Scaffolds a project from a template. `--template <name>` chooses one,
`--name <pkg>` sets the package name when it differs from the directory,
`--force` permits a non-empty target, and `--yes` takes every default.

Run with anything missing and it asks: a text prompt for the directory,
an arrow-key list for the template. Two rules make that safe to script
around. A flag is never re-asked, so `suku create app --template basic`
runs straight through. And nothing is asked unless both stdin and
stdout are terminals — in CI or behind a pipe a missing argument fails
with a message, because a prompt there does not fail, it hangs.

Prompts are implemented in the package rather than taken from a
dependency. A global CLI is installed by people who have not yet chosen
to trust anything, and arrow-key selection is under a hundred lines of
escape codes; that is cheaper than the supply chain. The keypress logic
is a pure reducer so it can be tested without a terminal.

Where a terminal exists, a non-empty target is a question rather than a
refusal — the refusal remains for when nobody can answer it.

Templates are **generated from the examples in §19**, by
`scripts/build-templates.mjs`, and the generated output is committed so
it ships in the package. They are never edited by hand: the examples are
built, typed and tested on every commit, and a hand-maintained copy
would drift from one silently — the first person to notice being
somebody whose scaffolded project does not compile. CI runs the
generator with `--check` and fails on any difference.

Every template offers the same commands — `dev`, `build`, `preview` —
even where its example does not. `examples/multi-tool` builds through
its own script to demonstrate the programmatic API, and had no `dev`
script at all; a template that scaffolds without one fails the first
thing anybody types. `build` keeps an example's own flags where it
already drives the CLI, because `mock-only` omits `--validate` on
purpose: §15.3 requires a mock build to refuse it.

The generator rewrites what is monorepo-specific and nothing else: the
`workspace:*` ranges become the published version, the shared
`tsconfig.base.json` is inlined because a template cannot extend a path
outside itself, the repository's own tests and their dependencies are
dropped, and `.gitignore` ships as `gitignore` because npm strips a file
of that name from a tarball — `suku create` renames it back.

Templates declare an `@` path alias for their own `src`, in both
`suku.config.ts` (for Vite) and `tsconfig.json` (for `tsc` and the
editor). Both are required: with one but not the other, either the
build fails or the editor reports errors for code that builds. The Vite
side resolves to an absolute path via
`fileURLToPath(new URL("./src", import.meta.url))` for the same reason
`@source` is mandatory below — 15.4 builds from a staging root, so a
relative alias resolves against that root and finds nothing.

Templates ship with Tailwind CSS v4 configured. It is a template
default, not a framework dependency: nothing in Suku imports it, and
removing the plugin and its two packages leaves a working project.

The configuration carries three deviations from Tailwind's defaults,
each forced by how MCP Apps run. `@source` is mandatory, because 15.4
builds each entry with Vite's root inside `node_modules/.suku` and
Tailwind's source detection skips `node_modules` — without it the build
succeeds and emits a stylesheet with no utilities in it, which presents
as an unstyled UI and no error. The `dark:` variant is rebound to the
`data-theme` attribute the host announces, since Tailwind's default
follows the operating system and the two can disagree. And theme colours read host style variables with local fallbacks, so a
UI matches a host that sends them without requiring one that does not.

Those variables arrive only because each template's root view calls
`useHostStyles()`, which applies `hostContext.styles.variables` to the
document element along with the theme attribute and `color-scheme`. It
reads the host context rather than the SDK's `App`, so it works on both
transports and a fixture can exercise host theming with no host
running — the `App` is deliberately not exposed by the runtime, which
is the transport seam.

The variable names are fixed by the MCP Apps spec. Using a name outside
that set does not fail: the variable is never set, the fallback is used,
and the host's palette is silently ignored — so the templates' names are
checked against the SDK's own declaration by a test.

It does not install dependencies or initialise a repository. Both decide
something that belongs to the user: which package manager, which
registry, and whether the directory is its own repository at all.

`suku dev` expected behavior:

- Start Vite development server.
- Resolve mock settings from CLI flags, `.env` files, and config, and report the result with its source.
- Discover all configured entries.
- Load fixtures, when mocking is on.
- Provide individual browser preview routes.
- Mount the inspector, when mocking is on.
- Watch source, fixture, and `.env` files.
- Report build and fixture errors.
- Show available UI entries and scenarios.

A change to a `.env` file must restart the dev server or re-resolve settings, not silently keep stale values.

### `suku mock check`

The check loads the fixture modules and reads them, rather than parsing their source. An earlier version matched tool names with regular expressions and reported nested `structuredContent` keys as tools, which is worse than no report: it is a list of problems that do not exist.

It reports:

- **Fixtures** — tool names the fixtures declare, base and scenario overrides together.
- **Scenarios** — every scenario name.
- **Invoked** — tools a UI is opened with, from each `invocation` fixture.
- **Called** — tool names found at call sites in source.

A called tool with no fixture is an error and exits non-zero: strict mode rejects that call at runtime. An unused fixture is reported but does not fail, and a fixture reached through an invocation counts as used — it supplies the UI's first render, even though no call site names it.

Call-site detection is textual, so a dynamically computed tool name is invisible to it. The report is advisory and says so; fixture **shapes** are checked by TypeScript against `SukuToolMap`, not here.

With mocking off, `suku dev` skips fixture loading and the inspector entirely, and runs against whatever host or server the developer has configured.

`suku mock check` reports:

- Tools with fixtures but no matching entry usage.
- Tool calls in source with no fixture.
- Fixtures whose shape does not match the declared result type.

## 15.2 Standalone Preview

Individual React entries must run in a browser outside an MCP host.

This is the mock layer's primary delivery, not a separate feature: the standalone preview is a normal entry rendered with a mock runtime.

Do not introduce fake production MCP behavior into the runtime.

## 15.3 Static Mock Deploy

With `SUKU_MOCK=true` in the build environment, or `mock.enabled: true` in config, `suku build` produces per-tool directories that run entirely on fixtures.

For a static preview host, pair it with `format: "singlefile"` or a static file server, since there is no MCP server to do serve-time inlining.

This is for design review and stakeholder preview. It must be clearly distinguishable from a production artifact:

- Emit `suku-manifest.json` with `"mock": true`.
- Print a prominent build warning.
- Refuse to run if `--validate` is passed, since a mock bundle cannot pass production validation.

---

# 16. Testing

Use Vitest. Use Playwright for browser-level integration tests.

## 16.1 Core Tests

- Runtime initialization.
- Runtime disposal.
- Duplicate initialization.
- Connection state.
- Tool invocation.
- Error handling.
- Event subscriptions.
- Context updates.
- Capability detection.
- Transport injection.
- Runtime behaves identically across bridge and mock transports for the same scripted responses.

## 16.2 React Tests

- Provider initialization.
- Provider cleanup.
- Hook behavior.
- Loading state.
- Result state.
- Error state.
- Concurrent requests.
- React Strict Mode.
- Unmount behavior.
- Externally supplied runtime.

## 16.3 Mock Tests

- Static fixtures resolve.
- Dynamic fixtures receive arguments.
- Async fixtures resolve.
- Latency is applied, including range form.
- `latency: "never"` holds the loading state.
- Error fixtures produce the real error type.
- Scenario override precedence.
- `"*"` merges under tool-specific entries.
- Strict mode rejects unfixtured tools.
- Non-strict mode warns and returns empty.
- Entry-scoped fixtures merge over shared fixtures.
- Mock host capability absence matches real absence.
- Call recording and `reset()`.
- Runtime scenario switching emits host events.
- `SUKU_MOCK` truthy and falsy spellings parse correctly.
- Resolution precedence: CLI flag beats env, env beats config, config beats default.
- `SUKU_MOCK=false` yields the bridge transport with no fixture loading.
- A project with no `mock` config block and no env var runs on the bridge.
- A project with the mock package uninstalled builds and runs.

## 16.4 Build Tests

- Multiple entries discovered.
- Explicit entries accepted.
- Invalid entries rejected.
- One directory emitted per entry.
- Each entry's HTML references only files inside its own directory.
- **No shared chunk emitted across entries.**
- **Deleting every other entry directory leaves an entry working.**
- Asset filenames are content-hashed.
- A source change in one tool leaves the other tools' asset hashes unchanged.
- Shared components compile into each entry's own bundle.
- Manifest generated and schema-valid at version 1.
- Manifest lists every asset, in load order, with correct types.
- A server can build a working document from the manifest alone.
- Unique resource URIs.
- No missing asset references.
- Strategy A rewrites asset URLs to the configured absolute base.
- Strategy A without domain declarations fails the build.
- Strategy B inlining produces a document with no external references.
- `format: "singlefile"` produces one self-contained document per tool.
- Per-entry build failure is reported per entry and fails the command.
- **No mock code in production output.**
- **No fixture data string in any emitted file — HTML, JS, or CSS.**
- **A production entry statically importing a fixture file fails the build.**
- **No non-`SUKU_*` `.env` value in any emitted file.**
- **`SUKU_MOCK=true` at build time produces a mock bundle flagged in the manifest.**

## 16.5 Integration Tests

Create an example MCP server that:

- Registers four tools.
- Registers four UI resources.
- Uses generated manifest data.
- Invokes the correct UI resources.
- Returns structured content.
- Includes text-only fallback.
- Supports multiple tools referencing a shared resource.

Then assert parity: the same component tree, driven by fixtures and by the real server, produces the same rendered output for the same result payload.

## 16.6 Browser Tests

Playwright. These catch the failures unit tests structurally cannot — the ones that produce a blank frame with no error `[§8.4]`.

- A built entry loads and renders in a real browser.
- **Strategy B: an inlined document renders with no network requests.**
- **Strategy A: a document loads its assets from the configured origin, and fails visibly — not silently — when that origin is unreachable.**
- A document rendered through `srcdoc` renders correctly, which is the inline-rendering case that motivates §8.4.
- SRI mismatch is surfaced rather than swallowed.
- A tool directory copied on its own, with every sibling deleted, still renders.
- The dev server serves every entry route.
- Scenario switching via `?scenario=` changes rendered output.
- The inspector mounts, and is absent from a production build.

---

# 17. Security Requirements

MCP Apps execute in host-controlled environments. Suku must respect the official security model.

1. Do not bypass the MCP Apps bridge.
2. Do not assume arbitrary parent-window access.
3. Do not expose secrets in frontend builds.
4. Do not embed server-side credentials.
5. Preserve iframe sandbox assumptions.
6. Support CSP metadata.
7. Support declared connection domains.
8. Support declared resource domains.
9. Validate generated resource metadata.
10. Avoid arbitrary remote script loading.
11. Keep server authorization server-side.
12. Do not treat frontend validation as security enforcement.
13. **Do not place real credentials, tokens, customer data, or production records in fixtures.** Fixtures are committed source. Document this and state it in the fixture file template.
14. **Do not let mock mode weaken a security control.** Mocking a capability must not grant access the real host would deny.
15. **An `assetBaseUrl` origin must be declared in the resource's CSP and resource-domain metadata.** The build fails otherwise `[§8.4]`.
16. **Escape inlined asset content.** A `</script>` sequence inside a bundle must not be able to break out of its tag `[§18.3]`.
17. **Emit Subresource Integrity hashes for remote assets.** Default on for Strategy A `[§8.4]`.
18. **Do not treat an asset origin's own CSP as a control over the iframe.** The iframe's permission comes from the resource CSP Suku emits; the origin's obligation is CORS `[§8.4]`.

Support relevant UI resource metadata such as CSP and domain declarations through explicit configuration.

Per-tool output widens the surface here: under Strategy A the app loads executable code from a remote origin, which requirement 10 otherwise warns against. That is acceptable only with an explicitly declared, consumer-configured domain — never a guessed or defaulted one.

---

# 18. Server Integration Examples

Suku must remain server-language independent. Initially provide two reference integrations.

Because the build emits per-tool directories rather than single documents, every integration must resolve an entry's assets before serving it. Both reference integrations must ship an inlining helper `[§8.4]`.

## 18.1 TypeScript MCP Server

Use:

- `@modelcontextprotocol/ext-apps/server`
- `registerAppTool`
- `registerAppResource`
- `RESOURCE_MIME_TYPE`

Demonstrate:

- Reading `suku-manifest.json`.
- Reading an entry's HTML and its listed assets.
- **Inlining assets at read time into one document (Strategy B).**
- **The Strategy A alternative: serving assets over HTTP with the matching CSP and domain declarations.**
- Registering resources with the official SDK.
- Associating tools with resource URIs.
- Structured content and text fallback.

Ship the inlining helper as a package, `@code4mk-dev/mcp-suku-server`, not as a snippet to copy. The example then demonstrates the package rather than restating it.

## 18.2 Servers in other languages

Suku ships one reference server, in TypeScript. It is not privileged:
everything a server needs is in `dist/suku-manifest.json`, and §9.1 ends
at that file. An implementation in another language must:

- Read the manifest, and nothing else, to learn what exists.
- Read an entry's HTML and the assets the manifest lists for it.
- Inline those assets at read time, in the manifest's order — never an
  order recovered by re-parsing the HTML.
- Register UI resources, associate tools with resource URIs, and serve
  the MIME type of §8.1.
- Return structured content, and a text fallback.

A Python implementation built on FastMCP shipped in
`examples/multi-tool/server-python` through the first release, with a
test asserting it produced byte-identical documents to the TypeScript
one. Both were removed: one reference server is the supported surface,
and a second that nobody is paid to maintain decays into a worked
example of an older manifest.

Anyone writing one should test it against the TypeScript server's output
rather than against this prose. Prose is not a conformance suite, and
§18.3 is the part that actually has to match.

## 18.3 Inlining Helper Requirements

Any implementation must:

- Take a manifest and an entry id, and return one self-contained HTML string.
- Use the manifest's asset order, not a re-parse of the HTML `[§9.1]`.
- Escape asset content so a `</script>` sequence inside a bundle cannot break out of the tag it is inlined into.
- Be deterministic: identical inputs produce an identical document.
- Change nothing in the application code beyond substituting asset references.
- Fail loudly on a missing asset file rather than emitting a partial document.
- Be covered by a test asserting the result has no external references.
- Read every asset **before** emitting anything, so a missing file fails before a partial document exists.
- Fail when the manifest lists an asset the document does not reference: the two disagreeing means the build directory is stale.
- Refuse to inline a Strategy A build, and say what to use instead. Its references are absolute by design.
- Escape `</style>` in inlined CSS as well. A style element ends the same way a script element does, and CSS has no escape character, so the sequence is encoded (`\3c /style`).
- Refuse a manifest path that escapes the build directory.

The `</script>` escaping is not optional. A bundled string literal containing that sequence will otherwise truncate the inlined script and produce a blank, silently broken UI.

---

# 19. Example Applications

## Example 1: Basic

One MCP tool and one UI resource. Validates the complete basic lifecycle.

## Example 2: Multi-tool

Four independent tools and four independent UI entries.

```text
get_projects     → apps/projects/
get_analytics    → apps/analytics/
create_ticket    → apps/tickets/
search_customers → apps/customers/
```

Validates the core multi-entry architecture.

## Example 3: Shared UI

```text
get_project
update_project
delete_project
       |
       ▼
apps/project-management/
```

Validates many-to-one tool/resource mapping.

This example is the acceptance test for `useToolInvocation()` `[§10.4]`: the UI must branch on which of the three tools rendered it. If that hook is missing or wrong, this example cannot be written, which is why it is worth building early.

## Example 4: Dashboard

Metric cards, data table, search, filters, loading states, error states, tool invocation. Validates realistic application complexity.

## Example 5: Mock-only

A project with **no server package at all**. Fixtures, four entries, every scenario, and the inspector.

Purpose: prove that a frontend developer can be productive on day one, and give a UI agent a working target. This example is the reference for how fixtures should be written.

---

# 20. Development Roadmap

Implement incrementally. Do not attempt the entire project in one pass.

## Phase 1 — Foundation

- Set up pnpm workspace.
- Set up TypeScript configuration.
- Set up Vitest.
- Create `packages/ui/core`.
- Integrate official MCP Apps SDK.
- Define runtime contracts.
- **Define the `SukuTransport` contract and the bridge implementation.**
- **Define `SukuToolMap` for consumer declaration merging** `[§13.3]`.
- Implement lifecycle management.
- Implement tool invocation abstractions.
- **Implement invocation context** `[§10.4]`.
- Add unit tests.

Deliverable: working framework-independent core with an injectable transport.

## Phase 2 — React

- Create `packages/ui/react`.
- Implement provider, including the `runtime` prop.
- Implement context.
- Implement hooks.
- **Implement `useToolInvocation()`** `[§12.2]`.
- Handle runtime initialization and cleanup.
- Add React tests.

Deliverable: working React MCP App.

## Phase 3 — Mock Layer

Moved ahead of the build pipeline, because it unblocks UI work immediately and because it is the cheapest way to test Phases 1 and 2.

- Create `packages/ui/mock`.
- Implement the mock transport.
- Implement `defineMocks` and fixture typing against `SukuToolMap`.
- Implement static, dynamic, and async fixtures.
- Implement invocation fixtures and resolution `[§13.3]`.
- Implement latency, error, and scenario simulation.
- Implement mock host context and capabilities.
- Implement env/`.env` resolution and the precedence chain, including the off path.
- Implement `createMockRuntime` and `MockSukuProvider`.
- Add mock tests.

**Scope boundary.** There is no `suku dev` yet; the Vite package is Phase 4. Phase 3 is verified through Vitest, a browser-level test, and one example run under plain `vite` with a hand-written `index.html`. Do not build a dev server here to make the deliverable look better — that work belongs to Phase 4 and would be thrown away.

Deliverable: a React MCP App UI rendering from fixtures in a browser, with no server and no host, under a plain Vite setup.

## Phase 4 — Multi-entry Build

- Create Vite integration.
- Define configuration.
- Implement entry discovery and explicit entries.
- Generate HTML entry documents.
- Implement per-entry build orchestration.
- Implement asset resolution strategies A and B.
- Generate manifest.
- Implement mock injection in dev and mock exclusion in build.
- Validate generated resources.

Deliverable: four independent per-tool application directories from one project, with no shared chunks and no mock code.

## Phase 5 — Server Integration

- Build TypeScript example.
- Implement manifest consumption examples.
- Register tools and resources.
- Test tool-to-resource mapping, shared resources, text fallback.
- Add the mock-vs-real parity test.

Deliverable: complete multi-tool MCP application.

## Phase 6 — Developer Experience

- `suku` CLI: `dev`, `build`, `preview`, `entries`, `mock check`.
- Dev inspector panel.
- Scenario switching from the URL and the toolbar.
- Build validation command.
- Static mock deploy.

Deliverable: practical development workflow.

## Phase 7 — Production Readiness

- Security review.
- Host compatibility testing.
- Build optimization.
- API stabilization.
- Documentation.
- CI/CD.
- npm package publishing under `@code4mk`.

Deliverable: Suku v1.0.

---

# 21. Acceptance Criteria

The MVP is complete when all of the following hold.

1. A developer can create an MCP App using React and TypeScript.
2. A project can contain multiple independent UI entry files.
3. Four or more UI applications build independently.
4. Each UI has its own independent output directory, with no shared chunks.
5. Each UI has a unique resource URI.
6. A manifest describes all generated resources.
7. Multiple tools can reference one UI resource.
8. Each UI has its own runtime instance.
9. React hooks can invoke MCP tools.
10. Tool loading, results, and errors are handled.
11. **A UI renders from its invocation context without an extra round trip** `[§10.4]`.
12. **A shared UI resource can tell which of its tools invoked it.**
13. Host capabilities are detected safely.
14. Generated output can be registered as an MCP resource.
15. The TypeScript server example works.
16. A server in another language can be written from the manifest alone.
17. Text-only fallback is supported.
18. Build output is validated.
19. Security requirements are documented and tested.
20. Automated tests cover runtime, React, mock, build, and browser behavior.
21. **`suku dev` renders every UI entry with mock data, with no MCP server running.**
22. **Component code requires no change to move from mock to real transport.**
23. **Loading, empty, and error states are reachable through scenarios without editing fixtures.**
24. **Production build output contains no mock code or fixture data, enforced by a test.**
25. **`SUKU_MOCK` in a `.env` file turns mocking on or off with no code or config change.**
26. **A project with no `mock` config and no mock package installed builds and runs normally.**
27. **All published packages use the `@code4mk-dev/mcp-suku-*` name pattern.**

---

# 22. Engineering Standards

## Architecture

- Respect package boundaries.
- Keep core independent of React.
- Keep core independent of the mock package.
- Keep server integration independent of the frontend.
- Use official MCP Apps SDK abstractions.
- Avoid unnecessary abstractions.
- Avoid premature plugin systems.
- Avoid global mutable state.
- Keep runtime lifecycle explicit.
- Keep the transport seam the single point of mock substitution.

## TypeScript

- Strict TypeScript mode.
- Avoid `any`.
- Export public types deliberately.
- Prefer official SDK types.
- Use explicit return types for public APIs.
- Validate external configuration.
- Maintain type safety across package boundaries.
- Fixtures are type-checked against tool result types.

## Code Quality

- Write small, focused modules.
- Keep functions cohesive.
- Avoid unnecessary comments.
- Document public APIs.
- Add tests for meaningful functionality.
- Avoid unnecessary dependencies.
- Keep examples executable.

## Documentation

- Maintain root README.
- Document package APIs.
- Document architecture decisions.
- Provide working examples.
- Document limitations.
- Explain official MCP Apps concepts where needed.
- Document the mock layer as a first-class workflow, not an appendix.

## Git

- Use conventional commits.
- Keep changes scoped.
- Do not commit generated build artifacts unless explicitly required.
- Keep package versions consistent.
- Do not introduce breaking public API changes without documentation.

---

# 23. Technical References

- MCP Apps repository: https://github.com/modelcontextprotocol/ext-apps
- MCP Apps quickstart: https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/quickstart.md
- MCP Apps SDK server helpers: https://github.com/modelcontextprotocol/ext-apps/blob/main/src/server/index.ts
- MCP Apps specification types: https://github.com/modelcontextprotocol/ext-apps/blob/main/src/spec.types.ts
- Official React integration: https://github.com/modelcontextprotocol/ext-apps/tree/main/src/react
- Vite documentation: https://vite.dev/
- React documentation: https://react.dev/

Before implementation, inspect the current installed and published official SDK version. Do not rely on outdated examples or invent API signatures.

---

# 24. Instructions for Implementation

You are implementing Suku, an open-source React and TypeScript framework for MCP Apps.

The responsibility is a maintainable framework, not a demonstration application.

1. Read this specification completely before implementation.
2. Inspect the existing repository before modifying files.
3. Identify the current state of the codebase.
4. Verify the official MCP Apps SDK APIs and version.
5. Create an implementation plan based on the phases in this document.
6. Identify architectural decisions that need clarification.
7. Implement only one phase at a time.
8. Write tests alongside implementation.
9. Validate package boundaries and dependencies.
10. Do not skip the multi-entry architecture.
11. Do not skip the mock layer; it is MVP scope, not a nice-to-have.
12. Do not implement custom MCP protocol communication.
13. Do not introduce unnecessary packages.
14. Do not implement speculative features before the MVP.
15. Do not silently change the public API.
16. Keep the project buildable after each phase.
17. Use `@code4mk-dev/mcp-suku-*` naming everywhere. Never `@chp`, never `Soku`.

## Initial Task

Do not implement the complete framework immediately.

Start by:

1. Inspecting the repository.
2. Reviewing the official MCP Apps SDK.
3. Reviewing its official React and Vite examples.
4. Producing an architecture assessment.
5. Identifying implementation risks, especially around the transport seam, per-entry build orchestration, and asset resolution in hosts that render resources inline.
6. Proposing the initial monorepo structure.
7. Defining the core runtime and transport API contracts.
8. Defining the fixture API surface.
9. Creating an ordered implementation plan.

Present the architecture assessment and proposed contracts before making substantial implementation changes.

After approval, implement Phase 1.

## Definition of Success

Someone can create a project with multiple independent React UI entries, run one development command, see every UI populated with realistic mock data without any server, build independent per-tool resources, and connect those resources to MCP tools through any compatible MCP server implementation — with no change to the component code between those two worlds.

**Suku should make MCP App development feel like ordinary React development.**
