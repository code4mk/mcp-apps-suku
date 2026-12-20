import { fileURLToPath } from "node:url";

import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

/**
 * A project with no server at all.
 *
 * `enabled: true` rather than `"dev"`: this project has no real
 * transport to fall back to, so mocking stays on in a build too. That
 * build is a shareable static preview, not a deployable app — Suku
 * marks the manifest `"mock": true` and warns loudly.
 */
export default defineSukuConfig({
  name: "mail-client",

  mock: {
    enabled: true,
    latency: [80, 300],
    // Strict is the default and stays on: a tool with no fixture is a
    // mistake to fix, not an empty result to render.
    strict: true,
  },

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
