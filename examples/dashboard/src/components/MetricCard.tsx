import { useMemo, type ReactNode } from "react";

import { Delta } from "./Delta.jsx";
import { Sparkline } from "./Sparkline.jsx";
import { formatValue } from "@/lib/format.js";
import type { Metric } from "@/types.js";

/** A metric tile: the number, how it moved, and the shape behind it. */
export function MetricCard({ metric }: { metric: Metric }): ReactNode {
  const formatted = useMemo(() => formatValue(metric.value, metric.unit), [metric]);
  const exact = useMemo(
    () => new Intl.NumberFormat("en-GB").format(metric.value),
    [metric.value],
  );
  const tone = metric.delta === 0 ? "flat" : metric.delta > 0 === metric.riseIsGood ? "up" : "down";

  return (
    <article className="border-line bg-raised flex flex-col gap-2 rounded-lg border p-3">
      <h3 className="text-muted m-0 text-[11px] font-semibold tracking-wide uppercase">
        {metric.label}
      </h3>
      <div className="flex items-baseline justify-between gap-2">
        {/*
         * The tile shows a short number; the exact one stays reachable
         * on hover, because "1.3M requests" is the right size for the
         * tile and the wrong number to act on.
         */}
        <p
          className="m-0 text-[22px] leading-none font-semibold tracking-tight tabular-nums"
          title={exact}
        >
          {formatted}
        </p>
        <Delta value={metric.delta} riseIsGood={metric.riseIsGood} />
      </div>
      <Sparkline
        values={metric.series}
        tone={tone}
        label={metric.label}
        format={(value) => formatValue(value, metric.unit)}
      />
    </article>
  );
}
