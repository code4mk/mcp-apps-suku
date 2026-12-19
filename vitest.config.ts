import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/tests/**/*.test.ts", "packages/**/tests/**/*.test.tsx"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    environmentMatchGlobs: [
      ["packages/ui/react/**", "jsdom"],
      ["packages/ui/mock/**", "jsdom"],
    ],
    setupFiles: ["./packages/ui/react/tests/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/**/src/**"],
      exclude: ["**/*.d.ts", "**/index.ts"],
    },
  },
});
