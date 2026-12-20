import { fileURLToPath } from "node:url";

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
  vite: {
    plugins: [react(), tailwindcss()],
    /*
     * `@` means this project's `src`, so a tool three directories deep
     * imports `@/shared/ui.jsx` rather than counting dots.
     *
     * The path is absolute, resolved from this file. It has to be: Suku
     * builds each entry with Vite's root set to a staging directory under
     * `node_modules/.suku`, so a relative alias would be resolved against
     * that directory and point at nothing.
     */
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  },
});
