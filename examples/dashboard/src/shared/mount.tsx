import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createRuntime } from "virtual:suku/runtime";

import "../types.js";

export function mount(ui: ReactNode): void {
  const container = document.getElementById("root");
  if (!container) throw new Error("No #root element in the document.");

  createRoot(container).render(
    <StrictMode>
      <SukuProvider createRuntime={createRuntime}>{ui}</SukuProvider>
    </StrictMode>,
  );
}
