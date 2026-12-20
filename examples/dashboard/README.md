# Dashboard example

Realistic application complexity: metric cards, data tables, search,
filters, loading and error states, and a shared component library used
by all three tools.

```text
get_overview  → apps/overview/
get_revenue   → apps/revenue/
get_team      → apps/team/
```

## Run it

```bash
pnpm install
pnpm --filter @code4mk-dev/suku-example-dashboard dev
pnpm --filter @code4mk-dev/suku-example-dashboard build
pnpm --filter @code4mk-dev/suku-example-dashboard server
```

Scenarios: `empty`, `large`, `loading`, `slow`, `failing`, `dark`,
`standalone`.

## Filter in the UI, or on the server?

This example does both, on purpose, because the choice is real:

**Overview filters in the UI.** It already has every incident, so
filtering by status or searching by service is local. A round trip per
keystroke would be slower and would make the UI useless whenever the
server is slow.

**Revenue filters on the server.** It holds rows this UI never received,
so changing the plan is a new tool call.

The rule: filter where the data is. If the UI has it, do it in the UI.

## What per-tool output costs

Shared components are compiled into every tool's bundle rather than a
shared chunk. This example exists partly to measure that:

| Entry | Total | Gzipped |
| --- | --- | --- |
| `overview` | 472 KB | 137 KB |
| `revenue` | 471 KB | 136 KB |
| `team` | 470 KB | 136 KB |

**The number that matters is per entry, not the sum.** A host loads one
UI resource at a time, so duplication costs disk and build time — not
load time. The 1.4 MB total only reaches a user if a host renders two
Suku UIs simultaneously.

Most of that 137 KB is React. The shared component library is a small
fraction of it, so sharing a chunk between tools would save far less
than it appears — and would couple resources the protocol treats as
independent, breaking the guarantee that a tool's directory can be
copied out and served alone.

`tests/size.test.ts` holds a 200 KB gzipped budget per entry and checks
the three stay within 15% of each other. If one grows far beyond the
others, something tool-specific got large.

If per-tool size ever does become painful, the answer is Strategy A with
HTTP caching — the browser then fetches React once across all three —
not cross-tool chunk splitting.

## Accessibility worth copying

- Tables carry a `<caption>`, visually hidden. A table without one is
  unreadable aloud.
- Filters are real `<fieldset>`/`<legend>` radio groups, so they are
  keyboard-navigable.
- Loading uses `role="status"` and errors `role="alert"`, so a change of
  state is announced rather than silently appearing.
- Empty states distinguish "nothing exists" from "nothing matches your
  filters". They are different problems with different fixes.

## Fixtures are committed source

Everything in `src/mocks/data.ts` is invented — no real accounts,
revenue figures, incidents or people. See `docs/security-review.md`.
