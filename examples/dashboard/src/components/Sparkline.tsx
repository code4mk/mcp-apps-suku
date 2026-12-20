import { useMemo, useState, type ReactNode } from "react";

/**
 * A trend line small enough to sit inside a metric tile.
 *
 * It carries no axis, so it says "shape", not "value" — the number it
 * sits beside is the value. Hovering a bucket reveals that bucket's
 * figure, because a plot the reader cannot interrogate is decoration.
 */
export function Sparkline({
  values,
  tone,
  format,
  label,
}: {
  values: readonly number[];
  tone: "up" | "down" | "flat";
  format: (value: number) => string;
  label: string;
}): ReactNode {
  const [hover, setHover] = useState<number | null>(null);
  const width = 132;
  const height = 34;
  const pad = 3;

  const { points, x, y } = useMemo(() => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const xs = (i: number): number =>
      values.length === 1 ? width / 2 : pad + (i * (width - pad * 2)) / (values.length - 1);
    const ys = (v: number): number => height - pad - ((v - min) / span) * (height - pad * 2);
    return { points: values.map((v, i) => `${xs(i)},${ys(v)}`).join(" "), x: xs, y: ys };
  }, [values]);

  const stroke =
    tone === "up" ? "var(--color-up)" : tone === "down" ? "var(--color-down)" : "var(--color-faint)";
  const last = values.length - 1;
  const shown = hover ?? last;

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block overflow-visible"
        role="img"
        aria-label={`${label} trend, ${values.length} buckets, ending at ${format(values[last] ?? 0)}`}
      >
        <polyline
          points={points}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* The end cap, and the hovered point when there is one. */}
        <circle cx={x(shown)} cy={y(values[shown] ?? 0)} r={3} fill={stroke} />
        {/* Hit targets, wider than the marks they select. */}
        {values.map((_, i) => (
          <rect
            key={i}
            x={x(i) - width / values.length / 2}
            y={0}
            width={width / values.length}
            height={height}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>
      {hover !== null ? (
        <output className="bg-ink text-surface pointer-events-none absolute -top-6 left-0 rounded px-1.5 py-0.5 text-[11px] whitespace-nowrap">
          {format(values[hover] ?? 0)}
        </output>
      ) : null}
    </div>
  );
}
