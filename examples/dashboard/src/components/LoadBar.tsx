import type { ReactNode } from "react";

/** A proportion, drawn. The number stays beside it for the exact value. */
export function LoadBar({ value }: { value: number }): ReactNode {
  const pct = Math.round(value * 100);
  return (
    <span className="flex items-center gap-2">
      <span className="bg-sunken h-1.5 w-20 overflow-hidden rounded-full">
        <span
          className="bg-accent block h-full rounded-full"
          style={{ width: `${pct}%` }}
          aria-hidden="true"
        />
      </span>
      <span className="num text-muted">{pct}%</span>
    </span>
  );
}
