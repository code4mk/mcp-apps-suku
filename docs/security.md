# Security

What Suku guarantees, where each guarantee is enforced, and what it
cannot enforce for you. Every row below names the test that holds it,
because a requirement with no test is a requirement that stays true
until someone refactors.

## No environment value reaches the bundle

A UI resource is a document. Anything inlined into it is readable by
anyone who can read the resource, so the build treats the environment as
off-limits by default.

`envPrefix` is **`SUKU_PUBLIC_`** — not `SUKU_`. The distinction matters:
`SUKU_` is this project's own prefix, so a developer naturally puts
project values behind it, and a `.env` holding `SUKU_API_KEY=…` would
have been inlined as a string literal into the production bundle. It
once was; the prefix was narrowed for exactly that reason.

So:

| Variable | Reaches the bundle |
| --- | --- |
| `DATABASE_URL` | No — unprefixed |
| `SUKU_API_KEY` | No — `SUKU_`, not `SUKU_PUBLIC_` |
| `SUKU_PUBLIC_ANALYTICS_ID` | **Yes** — you named it public, which is the opt-in |

The six documented `SUKU_*` settings keys are read by the tooling and
injected as resolved literals through `define`. They are never passed
through as environment values.

Held by `packages/vite/tests/security.test.ts`: an undocumented `SUKU_`
variable stays out, an unprefixed one stays out, and a `SUKU_PUBLIC_`
one is exposed.

Server credentials are not a build concern at all. Your server reads the
manifest at serve time and never hands anything back to the build, so a
credential it holds cannot reach the bundle. See
[serving.md](serving.md).

## The mock is a local development tool

Fixtures are for your machine. Three things keep them there:

1. **A production build has mocking off.** `mock` defaults to false; it
   turns on only via `mock.enabled` in config, `SUKU_MOCK`, or an
   explicit `--mock`.
2. **A mock build says so, loudly and in the artifact.** It prints a
   warning, and the manifest it writes is flagged `"mock": true` — so a
   server reading that manifest can tell.
3. **`suku build --validate` refuses a mock build outright**, with an
   error rather than a warning. A fixture-backed artifact cannot pass
   production validation.

A fixture's `capabilities` are a value your app *reads*, never a
permission it is granted — mocking a capability on cannot turn a real
control off. Strict mode still refuses a tool with no fixture.

## Three controls, not one

A remote asset loads only if **all three** of these allow it. They are
separate systems and satisfying one says nothing about the others:

| Control | Who sets it | What it governs |
| --- | --- | --- |
| Resource CSP | Suku, via `resourceMeta` | What the UI document may fetch |
| CORS headers | The asset's origin | Whether that origin permits the read |
| Host policy | The MCP host | Whether the host allows remote origins at all |

Suku implements and tests the first. The second is yours to configure.
The third is the host's, and a host may refuse a remote origin outright
however correct the other two are — which is why serve-time inlining
(Strategy B) is the default.

## Requirements

| # | Requirement | Enforced in | Test |
| --- | --- | --- | --- |
| 1 | Do not bypass the MCP Apps bridge | `BridgeTransport` goes through `App` only; no direct frame messaging anywhere | `packages/ui/mock/tests/security.test.ts` — no `postMessage` to the parent |
| 2 | No arbitrary parent-window access | No `window.parent` access in any package | same |
| 3 | No secrets in frontend builds | `envPrefix: "SUKU_PUBLIC_"`; `define` carries resolved literals, never raw environment | `packages/vite/tests/security.test.ts` (3 tests) |
| 4 | No server-side credentials embedded | The server reads the manifest at serve time; the build never sees it | `reference/server/tests/endtoend.test.ts` |
| 5 | Preserve iframe sandbox assumptions | Suku adds no sandbox attributes and makes no assumption about the frame | — (nothing to enforce) |
| 6 | Support CSP metadata | `resourceMeta()` emits `csp` | `reference/server/tests/manifest.test.ts` |
| 7 | Declared connection domains | `resourceMeta({ connectDomains })` | same |
| 8 | Declared resource domains | `resourceMeta({ resourceDomains })` | same |
| 9 | Validate generated resource metadata | `validateOutput()`; compile-time assertions against the SDK types in `reference/server/src/mcp.ts` | `packages/vite/tests/build.test.ts`, `strategies.test.ts` |
| 10 | Avoid arbitrary remote script loading | Strategy B is the default and fetches nothing; Strategy A requires an explicitly configured origin and is never defaulted or guessed | `tests/browser/render.spec.ts` — no network requests at all |
| 11 | Server authorization stays server-side | Suku has no authorization surface; the mock answers from fixtures with no authorization step, which is recorded as the boundary | `packages/ui/mock/tests/security.test.ts` |
| 12 | Frontend validation is not enforcement | Documented; the mock test above states the boundary explicitly | same |
| 13 | No real data in fixtures | Stated in `defineMocks` JSDoc and in every example fixture | — (a convention; see below) |
| 14 | Mocking must not weaken a control | A fixture's capabilities are a value the app reads, never permission; strict mode still refuses an unfixtured tool | `packages/ui/mock/tests/security.test.ts` (3 tests) |
| 15 | `assetBaseUrl` origin declared in CSP | `resourceMeta()` adds the origin to `resourceDomains`, and throws when it cannot be parsed | `reference/server/tests/manifest.test.ts` |
| 16 | Escape inlined asset content | `escapeForScript` / `escapeForStyle` | `reference/server/tests/inline.test.ts` |
| 17 | SRI for remote assets | `applyIntegrity`, default on for Strategy A | `tests/browser/render.spec.ts` — accepted for untouched bytes, surfaced on a mismatch |
| 18 | An origin's own CSP is not a control over the iframe | Documented below with the three-control table; `resourceMeta` emits the resource CSP | `reference/server/tests/manifest.test.ts` |

## Not enforceable by Suku

**Requirement 13 is a convention, not a control.** Fixtures are ordinary committed source; nothing can stop a developer pasting a production record into one. Suku states the rule where it will be read — the `defineMocks` JSDoc, the spec, and the example fixtures — and that is the whole of the mitigation. A consumer who wants enforcement should add a secret scanner to their own pre-commit hooks.

**Requirement 5** has nothing to enforce: Suku neither sets nor reads sandbox attributes. It is listed so that a future change which *does* touch them is visibly a change to a security requirement.

## Residual risk

- **Strategy A has not been confirmed against a real host.** A host may refuse remote origins outright regardless of a correct resource CSP and origin CORS. Until that is tested against a real target, Strategy A should be treated as supported-but-unproven; Strategy B is the default for this reason.
- **No real-host testing at all.** Everything here is verified against the SDK, a real browser, and a real MCP server — not against a shipping host. Host-specific capability gaps are unknown.
- **Call-site analysis in `suku mock check` is textual** and cannot see a dynamically computed tool name. It is advisory and says so; it is not a security control.
