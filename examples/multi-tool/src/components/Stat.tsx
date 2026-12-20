import type { ReactNode } from "react";

/** A number worth looking at on its own. */
export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}): ReactNode {
  return (
    <article className="border-line bg-raised rounded-lg border p-3">
      <h3 className="text-muted m-0 text-[11px] font-semibold tracking-wide uppercase">{label}</h3>
      <p className="m-0 mt-1.5 text-[22px] leading-none font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {hint ? <p className="text-faint mt-1 mb-0 text-[11px]">{hint}</p> : null}
    </article>
  );
}
