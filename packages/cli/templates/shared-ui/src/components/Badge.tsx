import type { ReactNode } from "react";

/**
 * A state pill: Viewing, Updated, Deleted.
 *
 * The tone is looked up rather than interpolated into the class name.
 * Tailwind generates a class only when it finds the whole name in the
 * source, so `badge-${label}` would produce no styles at all.
 */
export function Badge({ label }: { label: string }): ReactNode {
  const tone =
    {
      updated: "border-good/40 text-up bg-good/10",
      deleted: "border-critical/40 text-critical bg-critical/8",
    }[label.toLowerCase()] ?? "text-muted border-line";

  return (
    <span className={`rounded-full border px-2 py-px text-[11px] font-medium ${tone}`}>
      {label}
    </span>
  );
}
