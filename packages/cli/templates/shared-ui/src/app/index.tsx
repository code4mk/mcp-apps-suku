import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createRuntime } from "virtual:suku/runtime";

import "../types.js";
import { ProjectAdminView } from "./view.jsx";

const container = document.getElementById("root");
if (!container) throw new Error("No #root element in the document.");

createRoot(container).render(
  <StrictMode>
    <SukuProvider createRuntime={createRuntime}>
      <ProjectAdminView />
    </SukuProvider>
  </StrictMode>,
);
