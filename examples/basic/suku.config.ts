import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

/**
 * The smallest complete Suku project.
 *
 * One tool, one UI. Everything here is a default except the name. Entry
 * discovery looks under `src/tools` for a directory per tool, fixture
 * discovery finds `src/mocks/index.ts`, and mocking is on in
 * development only.
 */
export default defineSukuConfig({
  name: "greeting-app",
  vite: { plugins: [react(), tailwindcss()] },
});
