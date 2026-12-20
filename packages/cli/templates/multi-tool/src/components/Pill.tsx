import type { ReactNode } from "react";

/**
 * A pill whose tone is looked up, never interpolated.
 *
 * Tailwind generates a class only if it finds the whole name in the
 * source, so `text-${tone}-500` compiles to nothing at all.
 */
export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad" | "info";
}): ReactNode {
  const toneClass = {
    neutral: "border-line text-muted",
    good: "border-good/40 text-up bg-good/10",
    warn: "border-warn/50 text-ink bg-warn/12",
    bad: "border-critical/40 text-critical bg-critical/8",
    info: "border-accent/40 text-accent bg-accent/8",
  }[tone];

  return (
    <span
      className={`inline-block shrink-0 rounded-full border px-2 py-px text-[11px] font-medium ${toneClass}`}
    >
      {children}
    </span>
  );
}
