import type { ReactNode } from "react";

/** The three states every data view has, and most forget to design. */

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="border-line text-muted rounded-lg border border-dashed px-4 py-8 text-center text-[12px]">
      {children}
    </div>
  );
}

/**
 * A skeleton, not a spinner.
 *
 * It reserves the space the content will occupy, so the panel does not
 * jump when the data lands — and in a host where the app is a small
 * pane, a jump is the difference between reading and re-finding.
 */
export function Loading({ what, rows = 3 }: { what: string; rows?: number }): ReactNode {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading {what}…</span>
      <div className="space-y-2" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="bg-sunken h-8 animate-pulse rounded-md" />
        ))}
      </div>
    </div>
  );
}

export function Failed({
  error,
  onRetry,
}: {
  error: Error;
  onRetry?: (() => void) | undefined;
}): ReactNode {
  return (
    <div className="border-critical/40 bg-critical/8 mb-3 rounded-lg border px-3 py-2.5" role="alert">
      <p className="text-critical m-0 text-[12px] font-medium">Something went wrong</p>
      <p className="text-muted mt-1 mb-0 text-[12px]">{error.message}</p>
      {onRetry ? (
        <button type="button" className="bg-accent mt-2 text-white" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
