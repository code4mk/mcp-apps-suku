import type { ReactNode } from "react";

/**
 * A change, shown as an arrow, a number and a word.
 *
 * Three things to get right, each of which is usually got wrong:
 *
 *   - Up is not always good. A rise in error rate is bad news, so the
 *     caller says which direction is the good one and the colour follows
 *     the meaning rather than the sign.
 *   - Colour never carries it alone. The arrow and the screen-reader
 *     word say the same thing for anyone who cannot see the hue.
 *   - Zero is neither. It gets the neutral ink, not a hopeful green.
 */
export function Delta({ value, riseIsGood }: { value: number; riseIsGood: boolean }): ReactNode {
  const good = value === 0 ? null : value > 0 === riseIsGood;
  const tone = good === null ? "text-faint" : good ? "text-up" : "text-down";
  const arrow = value === 0 ? "→" : value > 0 ? "↑" : "↓";
  const word = good === null ? "unchanged" : good ? "better" : "worse";

  return (
    <span className={`inline-flex items-baseline gap-1 text-[11px] font-medium ${tone}`}>
      <span aria-hidden="true">{arrow}</span>
      <span className="tabular-nums">
        {value > 0 ? "+" : ""}
        {value.toFixed(1)}%
      </span>
      <span className="sr-only">({word})</span>
    </span>
  );
}
