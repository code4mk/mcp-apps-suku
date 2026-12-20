import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createRuntime } from "virtual:suku/runtime";

import "../../types.js";
import { GreetingView } from "./view.jsx";

/**
 * The entry point.
 *
 * `virtual:suku/runtime` is the transport seam: this file never names a
 * transport, so the same code runs on fixtures in development and on
 * the real bridge in a build.
 */
const container = document.getElementById("root");
if (!container) throw new Error("No #root element in the document.");

createRoot(container).render(
  <StrictMode>
    <SukuProvider createRuntime={createRuntime}>
      <GreetingView />
    </SukuProvider>
  </StrictMode>,
);
