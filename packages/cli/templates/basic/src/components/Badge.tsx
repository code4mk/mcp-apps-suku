import type { ReactNode } from "react";

/** A neutral pill. */
export function Badge({ children }: { children: ReactNode }): ReactNode {
  return (
    <span className="border-line inline-block rounded-full border px-2 py-px text-[11px] font-medium">
      {children}
    </span>
  );
}
