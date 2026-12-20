import type { ReactNode } from "react";

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="border-line text-muted rounded-lg border border-dashed px-4 py-8 text-center text-[12px]">
      {children}
    </div>
  );
}
