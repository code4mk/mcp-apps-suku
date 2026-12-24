---
"@code4mk-dev/mcp-suku-core": major
"@code4mk-dev/mcp-suku-react": major
---

Keep the tool result when the host does not send `toolInfo`.

`InvocationTracker` assembled an invocation from two sources — identity
from `hostContext.toolInfo`, data from the `tool-input` and `tool-result`
notifications — and required the identity. `toolInfo` is optional in the
specification, so a host may render a view and send its result without
ever naming the call. On such a host `snapshot()` returned `null` while
holding the result, `useToolInvocation()` returned `null`, and every view
built on Suku fell through to its empty state with the data sitting
unread in the buffer.

What makes an invocation is now evidence that a call happened, not proof
of which call it was: a `tool-input`, `tool-result`, `tool-input-partial`
or `tool-cancelled` notification is enough. A `global` or `thread`
entrypoint still reports `null`, because a view opened without a call
receives none of those.

**Breaking.** `SukuInvocation.tool` is `Tool | undefined` and
`toolName` is `string | undefined`. Code that read `invocation.tool.name`
used to get a `null` invocation on these hosts and now gets an invocation
whose `tool` is undefined, so it needs a narrow:

```diff
-switch (invocation.toolName) {
-  case "get_projects": return <Projects result={invocation.result} />;
-}
+switch (invocation.toolName) {
+  case "get_projects": return <Projects result={invocation.result} />;
+  default:             return <Projects result={invocation.result} />;
+}
```

A view that serves one tool should stop switching altogether and read
`invocation.result`. The mock transport always sends `toolInfo`, so
`pnpm dev` is unchanged — which is exactly why this never showed up in
development.
