import { useHostContext } from "@code4mk-dev/mcp-suku-react";
import { useEffect, type ReactNode } from "react";

import "./app.css";

/** Follow the host's theme, on the document element so the page follows too. */
export function useHostTheme(): void {
  const theme = useHostContext()?.theme ?? "light";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    return () => document.documentElement.removeAttribute("data-theme");
  }, [theme]);
}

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

export function Loading(): ReactNode {
  return <p className="loading">Loading…</p>;
}

export function Failed({ error }: { error: Error }): ReactNode {
  return (
    <p className="failed" role="alert">
      {error.message}
    </p>
  );
}
