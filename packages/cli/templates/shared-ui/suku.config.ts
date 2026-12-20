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
  vite: { plugins: [react(), tailwindcss()] },
});
