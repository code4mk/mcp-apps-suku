import { useHostContext } from "@code4mk-dev/mcp-suku-react";
import { useEffect, type ReactNode } from "react";

import "./app.css";

/**
 * Follow the host's theme.
 *
 * The attribute goes on the document element, not on the frame, so the
 * page background follows too; a UI that only themes its own card shows
 * a white border around a dark host.
 */
export function useHostTheme(): void {
  const host = useHostContext();
  const theme = host?.theme ?? "light";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    return () => document.documentElement.removeAttribute("data-theme");
  }, [theme]);
}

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
  useHostTheme();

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
