import { useHostStyles } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

/*
 * The app's stylesheet, imported once from the component every screen
 * renders inside. Putting it here rather than in the barrel keeps
 * `components/index.ts` free of side effects, so a view that imports
 * two components does not pull in the rest of the library.
 */
import "@/app.css";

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
  meta,
  actions,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}): ReactNode {
  useHostStyles();

  return (
    <main className="mx-auto max-w-4xl p-4">
      <header className="border-line mb-4 flex flex-wrap items-start justify-between gap-3 border-b pb-3">
        <div className="min-w-0">
          <h1 className="m-0 text-[15px] font-semibold tracking-tight">{title}</h1>
          {subtitle ? <p className="text-muted mt-1 mb-0 text-xs">{subtitle}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {meta ? <span className="text-faint text-[11px]">{meta}</span> : null}
          {actions}
        </div>
      </header>
      {children}
    </main>
  );
}
