import { useHostStyles } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Badge } from "./Badge.jsx";

/*
 * The app's stylesheet, imported once from the component every screen
 * renders inside. Putting it here rather than in the barrel keeps
 * `components/index.ts` free of side effects, so a view that imports
 * two components does not pull in the rest of the library.
 */
import "@/app/app.css";

/** The page shell, shared by all three states this app renders. */
export function Shell({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: ReactNode;
}): ReactNode {
  useHostStyles();

  return (
    <main className="mx-auto max-w-2xl p-4">
      <header className="border-line mb-4 flex items-center gap-2 border-b pb-3">
        <h1 className="m-0 truncate text-[15px] font-semibold tracking-tight">{title}</h1>
        {badge ? <Badge label={badge} /> : null}
      </header>
      {children}
    </main>
  );
}
