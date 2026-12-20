import { useHostStyles } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

/*
 * The app's stylesheet, imported once from the component every screen
 * renders inside, so no view has to remember to pull it in.
 */
import "@/app.css";

/**
 * The page shell.
 *
 * Small as this example is, the shell is still a component rather than
 * markup inside the view: it is the one piece every screen shares, and
 * a second tool added tomorrow should not have to copy it.
 */
export function Shell({ children }: { children: ReactNode }): ReactNode {
  // Match the host's theme and colours. Called here, in the component
  // every screen renders inside, so each view does not repeat it.
  useHostStyles();

  return <main className="mx-auto max-w-md p-5">{children}</main>;
}
