import { fileURLToPath } from "node:url";

import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

/**
 * One UI resource, three tools.
 *
 * Entries are listed explicitly because discovery maps one directory to
 * one entry, and here three tools share a single entry. The
 * many-to-one mapping is made on the *server*, by pointing three tools
 * at the same resource URI — not here.
 */
export default defineSukuConfig({
  name: "project-admin",

  entries: {
    "project-management": "src/app/index.tsx",
  },

  mock: { enabled: "dev", latency: [100, 300] },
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
