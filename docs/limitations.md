# Known limitations

What Suku does not do, what has not been proven, and where the sharp
edges are. Written so nobody has to discover these by hitting them.

## Not verified against a real MCP host

**This is the big one.** Everything is verified against the MCP Apps
SDK, a real browser, and a real MCP server over stdio — but not against
a shipping host. Nothing here has rendered inside Claude Desktop or any
other client.

What that means in practice:

- Per-host capability gaps are unknown. The mock lets you *simulate* a
  host without `viewState`, but which hosts actually lack it is not
  documented here because it has not been measured.
- Host-specific rendering (`srcdoc` vs blob URL vs iframe `src`) is
  handled in theory. The single-file format is tested through `srcdoc`
  in a real browser; the others are not.
- A host's own domain allowlist may refuse things that are otherwise
  correct. See below.

## Strategy A (assets over HTTP) is unproven in a host

Three separate controls must all be satisfied for a remote asset to
load: the resource CSP Suku emits, CORS headers from the asset origin,
and the host's own policy. The first two are implemented and tested.
**The third cannot be tested without a host**, and some hosts refuse
remote origins outright regardless of the other two.

Serve-time inlining (Strategy B) is the default for this reason. Treat
Strategy A as supported-but-unproven until you have tried it against
your target host.

Related: a multi-file build cannot be opened from a `file://` path at
all — a browser refuses a module script from a `file://` origin. That is
a browser rule, not a Suku one. Serve it over HTTP, or inline it.

## Shared components are duplicated into every tool

By design. Each tool is a separately registered resource with its own
lifecycle, and a shared chunk would couple resources the protocol treats
as independent — breaking the guarantee that a tool's directory can be
copied out and served alone.

Measured on the dashboard example: **137 KB gzipped per entry**, most of
it React. The number that matters is per entry, because a host loads one
resource at a time. The sum only reaches a user if a host renders two
Suku UIs simultaneously.

If this ever becomes painful, the answer is Strategy A with HTTP caching
— the browser fetches React once across all tools — not cross-tool chunk
splitting.

## Entry discovery is one directory per tool

`src/tools/<entry>/index.tsx`. Anything else — several tools sharing one
UI, or an entry somewhere else entirely — must be listed explicitly in
`entries`. See the `shared-ui` example.

## `suku mock check` is advisory

It finds call sites by matching text, so a dynamically computed tool
name is invisible to it. It is a helpful report, not a guarantee, and
not a security control. Fixture *shapes* are checked by TypeScript
against your `SukuToolMap`, not by this command.

## Fixtures cannot be policed

"Do not put real credentials or customer data in fixtures" is a rule
stated in the spec, in `defineMocks`'s documentation, and in every
example — but fixtures are ordinary committed source and nothing can
stop it. If you want enforcement, add a secret scanner to your own
pre-commit hooks.

## A misspelled tool-map key used to be silent

`SukuToolMap` entries use `result:`. A misspelled or wrong key is not an
error on its own — the entry simply fails to match and every result
falls back to `unknown`, silently disabling the type safety the map
exists for. This happened in Suku's own flagship example and went
unnoticed.

`AssertToolsTyped` turns it into a compile error. Use it next to your
`declare module` block; every example does.

## Vite plugin types are not nominally checked

`SukuConfig["vite"]["plugins"]` is `unknown[]`, deliberately.
`PluginOption` is deeply recursive, so TypeScript compares two copies of
Vite nominally — and pnpm routinely gives a consumer's
`@vitejs/plugin-react` a different peer-hash variant of the same Vite
version than Suku resolved. The result was twenty lines about
`HotUpdatePluginContext` being "two different types with this name", for
a config that was entirely correct.

Everything else in the Vite config is still checked. Plugins go straight
to Vite, which validates them itself.

## The `suku` bin goes through a committed launcher

`packages/vite/bin/suku.mjs` is a four-line file that loads
`dist/cli.js`. It looks pointless and is not.

pnpm creates a package's bin shim **during install**, and silently skips
it when the target file does not exist. `dist/` is generated, not
committed, so on a fresh clone the target was absent, no `suku` shim was
created, and every example's build failed with `suku: not found`. A
machine that had built once before worked fine — the bug only appeared
for someone cloning for the first time, which is the worst audience for
it.

The launcher is committed, so the shim always links. If you point `bin`
back at `dist/cli.js`, you reintroduce this; a test in
`packages/vite/tests/binary.test.ts` asserts the bin target is a file
git tracks.

It also calls `main()` itself rather than relying on `cli.js`'s entry
guard, which compares `import.meta.url` with `process.argv[1]` — and
argv[1] is the launcher.

## Node 20, and changesets 2.x

The repo targets Node 20.19+. `@changesets/cli@3` calls a Node 22 API,
so it is pinned to 2.x. If the floor moves to Node 22, that pin can go.

## Nothing is published, and 1.0.0 will not mean what it usually means

No package is on npm yet. The release pipeline exists and runs the full
test suite, but it has never published. It stays skipped until an
`NPM_TOKEN` secret exists, so it does not fail on every push.

When it does publish, the first version will be **1.0.0** — because
changesets bumps a `fixed` group below 1.0.0 straight there, and the
alternative made `mock` diverge from the rest. It means "first complete
release", not "proven in production". Read this page, not the version
number. `docs/decisions/0002-versioning.md` has the measurements.
