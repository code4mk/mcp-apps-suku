/**
 * One import for the component library.
 *
 * Re-exports only — no side effects of its own, so a view that uses two
 * components does not pull in the others. The stylesheet is imported by
 * `Shell`, which every screen renders inside, rather than here: a side
 * effect in a barrel defeats tree-shaking for everything behind it.
 *
 * Import a single component directly when you prefer:
 *
 *     import { Card } from "@/components/Card.jsx";
 */
export { Badge } from "./Badge.jsx";
export { Card } from "./Card.jsx";
export { Empty } from "./Empty.jsx";
export { Field } from "./Field.jsx";
export { Shell } from "./Shell.jsx";
