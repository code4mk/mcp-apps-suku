import type { ReactNode } from "react";

/**
 * A status, as a dot plus the word itself.
 *
 * The dot is the fast read and the word is the true one. Anyone who
 * cannot separate the hues still gets the status, and nobody has to
 * learn what amber means in this particular product.
 */
export function StatusPill({ status }: { status: "open" | "mitigated" | "closed" }): ReactNode {
  const tone = {
    open: { dot: "bg-critical", text: "text-ink" },
    mitigated: { dot: "bg-warn", text: "text-ink" },
    closed: { dot: "bg-faint", text: "text-muted" },
  }[status];

  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] ${tone.text}`}>
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
}
