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

  vite: { plugins: [react(), tailwindcss()] },
});
