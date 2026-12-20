import type { ReactNode } from "react";

/**
 * A severity pill.
 *
 * The tone is looked up, not interpolated into the class name: Tailwind
 * generates a class only if it finds the complete name in the source,
 * so `badge-${severity}` would compile to nothing.
 */
export function Badge({ severity }: { severity: "high" | "medium" | "low" }): ReactNode {
  const tone = {
    high: "border-critical/40 text-critical bg-critical/8",
    medium: "border-warn/50 text-ink bg-warn/12",
    low: "border-line text-muted",
  }[severity];

  return (
    <span className={`inline-block rounded-full border px-2 py-px text-[11px] font-medium ${tone}`}>
      {severity}
    </span>
  );
}
