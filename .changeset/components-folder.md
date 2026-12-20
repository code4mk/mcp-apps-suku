---
"@code4mk-dev/suku-cli": minor
---

Split the templates' components one per file under `src/components`,
behind a re-export barrel.

Every template previously kept its whole component library in a single
file — `shared/ui.tsx` reached 433 lines in the dashboard — which is the
shape a generated project inherits and then grows. Now each component is
its own file, with `components/index.ts` re-exporting them, so
`import { Card, Frame } from "@/components"` still reads as one import
while `@/components/Card.jsx` works when you want one thing.

The barrel re-exports and nothing else. The stylesheet is imported by the
shell component every screen renders inside, not by the barrel, because a
side effect there is pulled into every entry that imports any component.
Measured on the dashboard: fifteen files behind a barrel produce
byte-identical bundles to the single file they replaced.

Non-component helpers moved to `src/lib`, and each app's stylesheet moved
to `src/app.css`.
