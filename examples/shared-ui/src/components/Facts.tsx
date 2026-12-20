import type { ReactNode } from "react";

/** A label/value list, which is what every one of these screens is. */
export function Facts({ rows }: { rows: readonly (readonly [string, string])[] }): ReactNode {
  return (
    <dl className="border-line bg-raised m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg border p-3">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted m-0 text-[11px] font-semibold tracking-wide uppercase">
            {label}
          </dt>
          <dd className="m-0 text-[13px]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
