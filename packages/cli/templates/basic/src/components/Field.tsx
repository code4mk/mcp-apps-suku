import type { ReactNode } from "react";

/** One labelled fact in a definition list. */
export function Field({ label, children }: { label: string; children: ReactNode }): ReactNode {
  return (
    <div>
      <dt className="text-muted m-0 text-[11px] font-semibold tracking-wide uppercase">{label}</dt>
      <dd className="m-0 mt-1 text-[13px]">{children}</dd>
    </div>
  );
}
