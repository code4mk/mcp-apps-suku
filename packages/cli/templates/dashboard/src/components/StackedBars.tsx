import { useId, useState, type ReactNode } from "react";

/**
 * Charts, drawn as SVG by hand.
 *
 * No charting library. Not out of purity — a dependency would be fine —
 * but because a template people copy should not start them off owing
 * 300kB to draw twelve bars, and because the arithmetic is the honest
 * part.
 *
 * The rules these follow, which are the ones that usually get broken:
 *
 *   - One y-axis. Never two scales on one frame.
 *   - Colour identifies a series and nothing else. It never encodes
 *     rank, and filtering the data never repaints the survivors.
 *   - Identity is never colour alone: every series is in the legend and
 *     the numbers are also in a table underneath.
 *   - Grid and axis recede. The data is the only thing with weight.
 */

/** Series colours, by plan. Fixed per entity, never by position. */
export const SERIES: Record<string, string> = {
  free: "var(--color-series-3)",
  team: "var(--color-series-1)",
  enterprise: "var(--color-series-2)",
};

function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

export interface StackRow {
  readonly label: string;
  readonly parts: readonly { key: string; value: number }[];
}

/**
 * Stacked bars: magnitude over time, split by a category.
 *
 * Stacked rather than grouped because the total is the question people
 * actually ask of revenue, and a stack answers it without arithmetic.
 * Grouped bars would answer "which plan is biggest" better — if that
 * were the question, this would be the wrong chart.
 */
export function StackedBars({
  rows,
  keys,
  format,
  formatAxis,
  caption,
}: {
  rows: readonly StackRow[];
  keys: readonly string[];
  /** Exact, for the tooltip. */
  format: (value: number) => string;
  /**
   * Short, for the axis. Separate from `format` on purpose: an axis
   * whose ticks mix "£50,000" with "£150k" makes the reader work out
   * that they are the same kind of number.
   */
  formatAxis: (value: number) => string;
  caption: string;
}): ReactNode {
  const titleId = useId();
  const [hover, setHover] = useState<{ row: number; key: string } | null>(null);

  const totals = rows.map((row) => row.parts.reduce((sum, part) => sum + part.value, 0));
  const max = niceCeiling(Math.max(...totals, 1));

  const height = 190;
  const padTop = 10;
  const padBottom = 26;
  const plot = height - padTop - padBottom;
  const barWidth = 100 / Math.max(rows.length, 1);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  return (
    <figure className="m-0">
      <div className="relative">
        {/* Y axis labels sit outside the plot so bars keep the full width. */}
        <div
          className="text-faint absolute left-0 flex flex-col justify-between text-[10px] tabular-nums"
          style={{ top: `${padTop}px`, height: `${plot}px`, transform: "translateY(-0.5em)" }}
          aria-hidden="true"
        >
          {[...ticks].reverse().map((tick) => (
            <span key={tick}>{formatAxis(tick)}</span>
          ))}
        </div>

        <div className="ml-11">
          <svg
            viewBox={`0 0 100 ${height}`}
            preserveAspectRatio="none"
            className="block h-[190px] w-full"
            role="img"
            aria-labelledby={titleId}
          >
            <title id={titleId}>{caption}</title>

            {/* Recessive grid. Hairlines, behind everything. */}
            {ticks.map((tick) => {
              const y = padTop + plot - (tick / max) * plot;
              return (
                <line
                  key={tick}
                  x1={0}
                  x2={100}
                  y1={y}
                  y2={y}
                  stroke="var(--color-grid)"
                  strokeWidth={0.4}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {rows.map((row, i) => {
              let cursor = 0;
              return (
                <g key={row.label}>
                  {keys.map((key) => {
                    const part = row.parts.find((p) => p.key === key);
                    const value = part?.value ?? 0;
                    if (value <= 0) return null;
                    const barHeight = (value / max) * plot;
                    const y = padTop + plot - cursor - barHeight;
                    cursor += barHeight;
                    const dim = hover !== null && hover.key !== key;
                    return (
                      <rect
                        key={key}
                        x={i * barWidth + barWidth * 0.18}
                        width={barWidth * 0.64}
                        y={y}
                        /* The 2px gap between segments is a surface-coloured
                           seam, not a transparent one, so stacked fills never
                           bleed into each other. */
                        height={Math.max(barHeight - 2, 0.5)}
                        fill={SERIES[key] ?? "var(--color-series-1)"}
                        opacity={dim ? 0.35 : 1}
                        onMouseEnter={() => setHover({ row: i, key })}
                        onMouseLeave={() => setHover(null)}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* Baseline, heavier than the grid but lighter than the data. */}
            <line
              x1={0}
              x2={100}
              y1={padTop + plot}
              y2={padTop + plot}
              stroke="var(--color-axis)"
              strokeWidth={0.6}
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* X labels in HTML, so they are not stretched by preserveAspectRatio. */}
          <div className="text-faint -mt-5 flex text-[10px]">
            {rows.map((row) => (
              <span
                key={row.label}
                className="overflow-hidden text-center text-ellipsis whitespace-nowrap"
                style={{ width: `${barWidth}%` }}
              >
                {row.label}
              </span>
            ))}
          </div>
        </div>

        {hover ? (
          <output className="bg-ink text-surface pointer-events-none absolute top-0 right-0 rounded px-2 py-1 text-[11px] whitespace-nowrap">
            {rows[hover.row]?.label} · {hover.key} ·{" "}
            {format(rows[hover.row]?.parts.find((p) => p.key === hover.key)?.value ?? 0)}
          </output>
        ) : null}
      </div>

      {/* Two series or more: a legend, always. */}
      <figcaption className="text-muted mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
        {keys.map((key) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-[2px]"
              style={{ background: SERIES[key] ?? "var(--color-series-1)" }}
              aria-hidden="true"
            />
            {key}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
