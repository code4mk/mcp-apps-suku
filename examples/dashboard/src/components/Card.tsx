import type { ReactNode } from "react";

/** A bordered surface. */
export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}): ReactNode {
  return <div className={`border-line bg-raised rounded-lg border p-3 ${className}`}>{children}</div>;
}
