import type { ReactNode } from "react";

/**
 * A skeleton, not a spinner: it holds the space the content will take,
 * so the panel does not jump when the data lands.
 */
export function Loading(): ReactNode {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="space-y-2" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="bg-sunken h-8 animate-pulse rounded-md" />
        ))}
      </div>
    </div>
  );
}
