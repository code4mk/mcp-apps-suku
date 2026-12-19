import { defineSukuConfig } from "@code4mk/mcp-suku-vite";
import react from "@vitejs/plugin-react";

export default defineSukuConfig({
  name: "project-management",

  // Entries are discovered from src/tools/*/index.tsx. List them
  // explicitly instead when a directory is not one-to-one with a tool.
  mock: {
    enabled: "dev",
    fixtures: "./src/mocks/index.ts",
    latency: [120, 400],
  },

  vite: {
    plugins: [react()],
  },
});
