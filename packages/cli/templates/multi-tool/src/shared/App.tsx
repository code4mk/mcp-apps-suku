import { useHostStyles } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import "./app.css";

/**
 * Shared chrome, imported by every tool.
 *
 * It is compiled into each tool's own bundle, duplicated by design: a
 * tool is a separately registered resource with its own lifecycle, and a
 * shared chunk would couple tools the protocol treats as unrelated.
 */
export function Frame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  children: ReactNode;
}): ReactNode {
  useHostStyles();

  return (
    <main className="p-4">
      <header>
        <h1 className="m-0 text-base font-semibold">{title}</h1>
        {subtitle ? <p className="text-muted mt-0.5 mb-3 text-[13px]">{subtitle}</p> : null}
      </header>
      {children}
    </main>
  );
}

/**
 * One line in a list: content on the left, meta on the right.
 *
 * A constant rather than a CSS class, so the utilities stay visible
 * where they are used and Tailwind can see them when it scans.
 */
export const row = "border-line flex justify-between gap-3 border-b py-2";

/** Secondary text inside a row. */
export const meta = "text-muted text-xs font-normal whitespace-nowrap";

/** The dimmer half of a two-part row label. */
export const preview = "text-muted text-[13px] font-normal";

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return <p className="text-muted">{children}</p>;
}

export function Failed({ error }: { error: Error }): ReactNode {
  return (
    <p className="text-danger" role="alert">
      {error.message}
    </p>
  );
}

export function Loading(): ReactNode {
  return <p className="text-muted">Loading…</p>;
}
