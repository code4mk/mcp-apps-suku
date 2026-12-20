# @code4mk-dev/mcp-suku-mock

Mock transport, typed fixtures and the dev inspector for
[Suku](https://github.com/code4mk/mcp-apps-suku).

**A development dependency.** A production build never imports it — the
generated runtime module's production branch does not mention this
package, so it cannot reach a bundle even as dead code, and a test
asserts that.

```bash
pnpm add -D @code4mk-dev/mcp-suku-mock
```

## Fixtures

```ts
import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

export default defineMocks({
  // The tool call that opened the UI, as a host would deliver it.
  invocation: { toolName: "get_projects", input: { status: "active" } },

  host: { theme: "light", locale: "en-GB" },

  tools: {
    get_projects: { structuredContent: { projects: [...] } },

    // A function fixture, so the result depends on the arguments.
    search: ({ query }) => ({ structuredContent: { results: find(query) } }),
  },

  scenarios: {
    empty:   { tools: { get_projects: { structuredContent: { projects: [] } } } },
    loading: { tools: { "*": { latency: "never" } } },
    slow:    { tools: { "*": { latency: 2500 } } },
    failing: { tools: { "*": { isError: true, content: [{ type: "text", text: "Unavailable." }] } } },
    dark:    { host: { theme: "dark" } },
  },
});
```

Shapes are checked against your project's `SukuToolMap`, so a fixture
that drifts from a declared result is a compile error.

### Fixtures are committed source

**Never put real credentials, tokens, customer data or production
records in one.** Nothing can enforce this; it is stated here because
this is where it will be read.

## In tests and stories

```tsx
import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";

render(
  <MockSukuProvider mocks={mocks} scenario="empty" latency={0}>
    <ProjectsView />
  </MockSukuProvider>,
);
```

## The inspector

`@code4mk-dev/mcp-suku-mock/inspector` mounts a panel beside your UI in
development: scenario switcher, call log with durations and replay, host
context editor, latency slider, and a "fail the next call" toggle. The
dev server mounts it for you.

It renders into a shadow root outside your app's root, starts collapsed,
and does not take focus — it sits over a UI you are working on.

## Licence

MIT © code4mk
