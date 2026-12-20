import type { ReactNode } from "react";

/** A bordered surface. */
export function Card({ children }: { children: ReactNode }): ReactNode {
  return <article className="border-line bg-raised rounded-xl border p-5">{children}</article>;
}
