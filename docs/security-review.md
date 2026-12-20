# Security Review

Audit of the implementation against the eighteen requirements in `docs/suku-spec.md` §17.

Reviewed at commit `3309448` plus the fixes below. Each requirement records **where it is enforced** and **what test holds it**, because a requirement with no test is a requirement that will be true until someone refactors.

## Findings

Two issues were found during this review. Both are fixed.

### 1. Every `SUKU_*` variable reached the client bundle — fixed

**Severity: high.** The Vite config set `envPrefix: "SUKU_"`, so Vite exposed *every* environment variable with that prefix through `import.meta.env`, not only the six documented settings keys.

`SUKU_` is this project's own prefix, so a developer will naturally put project-related values behind it. A `.env` containing `SUKU_API_KEY=…` was inlined as a string literal into the production bundle — a document that anyone able to read the UI resource can read.

The existing test covered only an *unprefixed* variable (`DATABASE_URL`), which passed trivially: Vite never exposes those. The gap was in the half the test did not look at.

**Fix:** `envPrefix` is now `SUKU_PUBLIC_`, an explicit opt-in namespace. The six settings keys are read by tooling and injected as resolved literals through `define`; they are never passed through as environment values. A consumer who genuinely wants a value in the bundle names it `SUKU_PUBLIC_*` and is thereby saying so.

**Tests:** `packages/vite/tests/security.test.ts` — an undocumented `SUKU_` variable stays out, an unprefixed one stays out, and a `SUKU_PUBLIC_` one is exposed.

### 2. `defineMocks` documented a scenario shape that no longer exists — fixed

**Severity: low**, but it is the first thing a developer copies. The JSDoc example showed `scenarios: { empty: { get_projects: … } }`, the shape from before scenarios were restructured to `{ tools, invocation, host }` (§13.5). Copying it produced a fixture that typechecked as an index-signature entry and silently never applied.

**Fix:** the example now shows the current shape, including a `host` scenario.

## Requirements

| # | Requirement | Enforced in | Test |
| --- | --- | --- | --- |
| 1 | Do not bypass the MCP Apps bridge | `BridgeTransport` goes through `App` only; no direct frame messaging anywhere | `packages/ui/mock/tests/security.test.ts` — no `postMessage` to the parent |
| 2 | No arbitrary parent-window access | No `window.parent` access in any package | same |
| 3 | No secrets in frontend builds | `envPrefix: "SUKU_PUBLIC_"`; `define` carries resolved literals, never raw environment | `packages/vite/tests/security.test.ts` (3 tests) |
| 4 | No server-side credentials embedded | Server integration lives in `@code4mk-dev/mcp-suku-server`, read at serve time; the build never sees it | `packages/server/tests/endtoend.test.ts` |
| 5 | Preserve iframe sandbox assumptions | Suku adds no sandbox attributes and makes no assumption about the frame | — (nothing to enforce) |
| 6 | Support CSP metadata | `resourceMeta()` emits `csp` | `packages/server/tests/manifest.test.ts` |
| 7 | Declared connection domains | `resourceMeta({ connectDomains })` | same |
| 8 | Declared resource domains | `resourceMeta({ resourceDomains })` | same |
| 9 | Validate generated resource metadata | `validateOutput()`; compile-time assertions against the SDK types in `packages/server/src/mcp.ts` | `packages/vite/tests/build.test.ts`, `strategies.test.ts` |
| 10 | Avoid arbitrary remote script loading | Strategy B is the default and fetches nothing; Strategy A requires an explicitly configured origin and is never defaulted or guessed | `tests/browser/render.spec.ts` — no network requests at all |
| 11 | Server authorization stays server-side | Suku has no authorization surface; the mock answers from fixtures with no authorization step, which is recorded as the boundary | `packages/ui/mock/tests/security.test.ts` |
| 12 | Frontend validation is not enforcement | Documented; the mock test above states the boundary explicitly | same |
| 13 | No real data in fixtures | Stated in `defineMocks` JSDoc, §13.7 and §17.13 | — (a convention; see below) |
| 14 | Mocking must not weaken a control | A fixture's capabilities are a value the app reads, never permission; strict mode still refuses an unfixtured tool | `packages/ui/mock/tests/security.test.ts` (3 tests) |
| 15 | `assetBaseUrl` origin declared in CSP | `resourceMeta()` adds the origin to `resourceDomains`, and throws when it cannot be parsed | `packages/server/tests/manifest.test.ts` |
| 16 | Escape inlined asset content | `escapeForScript` / `escapeForStyle`, in both the TypeScript and Python helpers | `packages/server/tests/inline.test.ts`, `crosslanguage.test.ts` |
| 17 | SRI for remote assets | `applyIntegrity`, default on for Strategy A | `tests/browser/render.spec.ts` — accepted for untouched bytes, surfaced on a mismatch |
| 18 | An origin's own CSP is not a control over the iframe | Documented in §8.4 with the three-control table; `resourceMeta` emits the resource CSP | `packages/server/tests/manifest.test.ts` |

## Not enforceable by Suku

**Requirement 13 is a convention, not a control.** Fixtures are ordinary committed source; nothing can stop a developer pasting a production record into one. Suku states the rule where it will be read — the `defineMocks` JSDoc, the spec, and the example fixtures — and that is the whole of the mitigation. A consumer who wants enforcement should add a secret scanner to their own pre-commit hooks.

**Requirement 5** has nothing to enforce: Suku neither sets nor reads sandbox attributes. It is listed so that a future change which *does* touch them is visibly a change to a security requirement.

## Residual risk

- **Strategy A has not been confirmed against a real host.** A host may refuse remote origins outright regardless of a correct resource CSP and origin CORS (§8.4, three-control table). Until that is tested against a real target, Strategy A should be treated as supported-but-unproven; Strategy B is the default for this reason.
- **No real-host testing at all.** Everything here is verified against the SDK, a real browser, and a real stdio MCP server — not against a shipping host. Host-specific capability gaps are unknown.
- **Call-site analysis in `suku mock check` is textual** and cannot see a dynamically computed tool name. It is advisory and says so; it is not a security control.
