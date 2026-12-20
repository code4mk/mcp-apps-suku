import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

export default defineSukuConfig({
  name: "project-management",

  // Entries are discovered from src/tools/*/index.tsx. List them
  // explicitly instead when a directory is not one-to-one with a tool.
  mock: {
    enabled: "dev",
    // `fixtures` is left unset so discovery runs: src/mocks/index.ts is
    // shared, and src/tools/<entry>/mocks.ts overrides it per entry.
    // Setting it here would pin one module for every entry.
    latency: [120, 400],
  },

  vite: {
    plugins: [react(), tailwindcss()],
  },
});
