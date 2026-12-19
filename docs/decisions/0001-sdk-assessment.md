# ADR 0001 — MCP Apps SDK Assessment

**Date:** 2026-12-20
**Status:** Accepted
**SDK:** `@modelcontextprotocol/ext-apps@2.2.0`
**Phase:** 1 investigation, per `suku-spec.md` §24

---

## Summary

The SDK supports everything Suku needs. One architectural assumption in the spec was wrong and has been corrected; one unstated hazard was found that materially shapes the runtime design.

| Question | Answer |
| --- | --- |
| Can the bridge sit behind `SukuTransport`? | **Yes.** `App` is a class with a clean method surface. |
| How is the invoking tool identified? | **`hostContext.toolInfo.tool`** — not the notification. Spec was wrong. |
| Does the SDK buffer tool notifications? | **No.** This is the main finding. |
| Does the official React package cover tool data? | **No.** Suku's hook fills a real gap. |

---

## 1. Transport seam is viable

`App` exposes what `SukuTransport` needs:

| `SukuTransport` | `App` |
| --- | --- |
| `connect()` | `connect(transport?, options?)` |
| `callTool()` | `callServerTool(params, options?)` |
| `getHostContext()` | `getHostContext(): McpUiHostContext \| undefined` |
| `getCapabilities()` | `getHostCapabilities(): McpUiHostCapabilities \| undefined` |
| `on()` | `addEventListener(event, handler)` / `removeEventListener` |
| `close()` | inherited from `Protocol` |

Note the naming: the SDK calls a server tool `callServerTool`, not `callTool`. Suku keeps `callTool` on its own surface; the bridge adapts.

`getHostContext()` and `getHostCapabilities()` are synchronous and return `undefined` before connection, which matches the spec's sync accessors and its "treat absence as normal" rule.

**Decision:** keep the transport seam as specified. No workarounds needed.

---

## 2. Invocation identity — spec corrected

The spec assumed the invoking tool's name arrived with the tool input. It does not.

```ts
interface McpUiToolInputNotification {
  method: "ui/notifications/tool-input";
  params: { arguments?: Record<string, unknown> };   // no name
}
```

The identity is in the host context:

```ts
interface McpUiHostContext {
  toolInfo?: {
    id?: RequestId;   // JSON-RPC id of the tools/call
    tool: Tool;       // full definition, including name and inputSchema
  };
  // ...
}
```

So an invocation is assembled from two sources:

- **Identity** — `getHostContext().toolInfo`, synchronous after connect.
- **Data** — `toolinput`, `toolinputpartial`, `toolresult`, `toolcancelled` events.

`toolInfo` is **optional**, and its absence is meaningful rather than exceptional: `global` and `thread` entrypoints open a view with no originating tool call. This is the spec's `null` invocation, and it validates returning `null` instead of throwing.

**Decision:** `SukuInvocation` carries the full `Tool`, the request id, input, partial input, result, and cancellation. `toolName` is a convenience alias for `tool.name`. §10.4 and §11.4 updated.

---

## 3. No event buffering — the significant finding

`EventDispatcher` is plain fan-out. From its own documentation:

> Dispatch an event to its singular handler and a listener snapshot.

There is no replay for listeners added later. **A notification dispatched before a listener is attached is lost.**

`connect()` performs the initialize handshake and sends `initialized`. The host may send `tool-input` and `tool-result` immediately after. A React component subscribing in an effect — after connection, after render — races the host.

This race fails in the worst way available: intermittently, more often on a fast host or a slow first render, and it presents as an empty UI with no error.

**Decision — this shapes the runtime:**

1. The runtime registers listeners for all four tool events **before** calling `app.connect()`.
2. The runtime holds the latest value for each.
3. `getInvocation()` is a **synchronous accessor over that buffer**, not a subscription.
4. A component mounting at any later time still sees the data.

The runtime is the buffer the SDK does not provide. This retroactively justifies the shape `getInvocation()` already had in the spec, for a reason the spec had not identified.

**Required test:** dispatch `toolresult` before any component mounts, then assert the component renders it. This test is the regression guard for the whole design.

---

## 4. Official React package — no overlap on tool data

`@modelcontextprotocol/ext-apps/react` ships:

`useApp`, `useAutoResize`, `useDocumentTheme`, `useHostStyleVariables`, `useHostFonts`, `useViewState`

There is **no hook for tool input or tool result**. `useToolInvocation()` is additive, and the buffering above is its substance.

**Decision:** do not reimplement what the SDK ships. Wrap or re-export `useDocumentTheme`, `useHostStyles`, and `useAutoResize` rather than writing parallel versions. Suku's distinct contributions in the React layer are the invocation hook, the mock-swappable runtime, and the typed tool map.

`useViewState` — host-saved, host-restored state — is worth evaluating later for the fill-in-forms-survive-republish problem. Out of scope for the MVP.

---

## 5. Smaller notes

- **Protocol version** `2025-11-21`; `LATEST_PROTOCOL_VERSION` is exported.
- **Partial tool input is supported**, so §10.3's "where supported" can become unconditional for this SDK version.
- **Cancellation is supported**, with an optional `reason`.
- `McpUiHostContext` has an index signature for forward compatibility, so unknown host fields must be preserved rather than stripped.
- `McpUiResourceCsp` and `McpUiResourcePermissions` exist, which is what §8.4 Strategy A will emit into. Confirm their exact shape when implementing Phase 4.
- Entry points are typed as `global` and `thread`, matching the no-invocation case.

---

## Impact on the plan

**No phase reordering.** The findings tighten Phase 1 rather than changing the sequence.

| Change | Where |
| --- | --- |
| `SukuInvocation` gains `tool`, `requestId`, `partialInput`, `cancelled` | §11.4 |
| Listeners registered before `connect()`, runtime buffers | §10.4, new Phase 1 task |
| Race test is mandatory | §16.1 |
| Wrap SDK React hooks rather than reimplement | §12.2 |
| Partial input and cancellation unconditionally supported | §10.3 |

**Still open, now the top risk:** whether a target host refuses remote asset origins under §8.4 Strategy A. Unanswerable from the SDK; needs a real host.

---

## Addendum — confirmed during implementation

Two things found while building the bridge, both strengthening section 3.

**The SDK agrees, in its own source.** `App` keeps a set it calls
`ONE_SHOT_EVENTS` — `toolinput`, `toolinputpartial`, `toolresult`,
`toolcancelled` — and `_assertHandlerTiming` warns, or throws under
`strict`, when one is registered after the handshake:

> `"<event>" handler registered after connect() completed the ui/initialize
> handshake. The host may have already sent this notification. Register
> handlers before calling app.connect().`

So "register before connect" is not an inference from the dispatcher's
shape; it is the SDK's own documented requirement. `createBridgeRuntime`
therefore defaults `strict: true`: Suku always registers early, so a
warning there means real misuse and should be loud.

**Host context is merged, not replaced.** `McpUiHostContextChangedNotification`
carries only changed fields, but `App` merges them into its stored context
*before* dispatching:

```js
if (event === "hostcontextchanged") this._hostContext = { ...this._hostContext, ...params };
```

The bridge therefore reads `app.getHostContext()` inside the handler rather
than using the notification payload, so consumers always see a whole context
instead of a fragment. Covered by a test.

**Mutation-checked.** Moving listener registration from the constructor to
after `await connect()` — the realistic regression, and what a React effect
would do — fails three tests across the transport and runtime layers. The
guard has teeth.

---

## Addendum 2 — found while building the React layer

**Disposing during an in-flight connect left the host connected.**
`BridgeTransport.close()` only called `app.close()` when it believed it
was connected, but React Strict Mode unmounts before `connect()`
settles, so the flag was still false and the connection leaked with
nothing left to close it. `close()` now waits for the in-flight
handshake before tearing down, and a connection opened after close was
requested is not announced to subscribers.

Found by the Strict Mode test, which is exactly what it is for. Guarded
now at the core level too, so it does not depend on a React test.

**A `rootDir` change silently broke the package entry points.** Moving
tests into the typecheck program changed `rootDir` from `./src` to `.`,
so output moved to `dist/src/` while `package.json` still pointed at
`dist/index.js`. Nothing caught it: the tests import from `src`, and
stale files from an earlier build kept the old paths resolving. Only a
consumer would have hit it.

`scripts/check-exports.mjs` now verifies that every declared `main`,
`types` and `exports` path exists after a build, and CI runs it. The
lesson generalises: a test suite that imports from `src` says nothing
about what gets published.

---

## Addendum 3 — the transport seam moved to a virtual module

Phase 4 needed a way for `SUKU_MOCK` to be a build-time decision without
the application naming a transport. Choosing one in application code
would have made turning mocks off a code change, and would have put an
import of the mock package in a production entry's graph.

`virtual:suku/runtime` resolves that: the plugin generates the module
from the resolved settings, and the production branch never mentions the
mock package, so it cannot reach the bundle even as dead code. Direct
imports of the mock package or of a fixture from a production entry are
build errors that name this module as the fix.

Stubbing them to an empty module was the alternative the spec allowed.
Rejected: it converts a mistake into an undefined value at runtime,
inside a host, which is the worst place to debug one.

**`isMock` does not constant-fold.** It is an ordinary exported binding,
and the bundle keeps it as a variable reference; only
`import.meta.env.SUKU_MOCK`, a define, becomes a literal. A branch that
must not ship has to be guarded by the define. Found by a test that
asserted the wrong thing and was rewritten to assert elimination
directly.
