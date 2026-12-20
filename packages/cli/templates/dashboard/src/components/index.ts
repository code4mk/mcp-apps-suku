/**
 * One import for the component library.
 *
 * Re-exports only — no side effects of its own, so a view that uses two
 * components does not pull in the other thirteen. The stylesheet is
 * imported by `Frame`, which every screen renders inside, rather than
 * here: a side effect in a barrel defeats tree-shaking for everything
 * behind it.
 *
 * Import a single component directly when you prefer:
 *
 *     import { Card } from "@/components/Card.jsx";
 */
export { Avatar } from "./Avatar.jsx";
export { Badge } from "./Badge.jsx";
export { Card } from "./Card.jsx";
export { DataTable, type Column } from "./DataTable.jsx";
export { Delta } from "./Delta.jsx";
export { Frame } from "./Frame.jsx";
export { LoadBar } from "./LoadBar.jsx";
export { MetricCard } from "./MetricCard.jsx";
export { SearchBox } from "./SearchBox.jsx";
export { Section } from "./Section.jsx";
export { SegmentedControl } from "./SegmentedControl.jsx";
export { Sparkline } from "./Sparkline.jsx";
export { StackedBars, SERIES, type StackRow } from "./StackedBars.jsx";
export { StatusPill } from "./StatusPill.jsx";
export { Empty, Failed, Loading } from "./States.jsx";
