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
  return (
    <main className="frame">
      <header>
        <h1>{title}</h1>
        {subtitle ? <p className="subtitle">{subtitle}</p> : null}
      </header>
      {children}
    </main>
  );
}

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return <p className="empty">{children}</p>;
}

export function Failed({ error }: { error: Error }): ReactNode {
  return (
    <p className="failed" role="alert">
      {error.message}
    </p>
  );
}

export function Loading(): ReactNode {
  return <p className="loading">Loading…</p>;
}
