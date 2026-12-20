import type { ReactNode } from "react";

/**
 * One line in a list: content on the left, meta on the right.
 *
 * Constants rather than CSS classes, so the utilities stay visible
 * where they are used and Tailwind can see them when it scans.
 */
export const row =
  "border-line/70 flex items-center justify-between gap-3 border-b py-2.5 last:border-b-0";

/** Secondary text inside a row. */
export const meta = "text-muted text-xs font-normal whitespace-nowrap";

/** The dimmer half of a two-part row label. */
export const preview = "text-muted text-[13px] font-normal";

/** A list with a border around it, so rows read as one object. */
export function List({ children }: { children: ReactNode }): ReactNode {
  return <ul className="border-line bg-raised rounded-lg border px-3">{children}</ul>;
}
