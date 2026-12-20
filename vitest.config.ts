import { join } from "node:path";

import { defineConfig, type Plugin } from "vitest/config";

/**
 * Resolves each example's `@` alias.
 *
 * Every example declares `@` → its own `src`, in its own `suku.config.ts`
 * and `tsconfig.json`. One runner covers all of them here, so a single
 * static alias cannot work: `@` has to mean a different directory
 * depending on which example the importing file belongs to.
 *
 * So resolve it from the importer. A test in `examples/dashboard`
 * gets the dashboard's `src`, and one in `examples/mock-only` gets
 * mock-only's, which is exactly what each project's own config says.
 */
function exampleAlias(): Plugin {
  return {
    name: "suku-example-alias",
    resolveId(source, importer) {
      if (!source.startsWith("@/") || importer === undefined) return null;
      const root = /^(.*[/\\]examples[/\\][^/\\]+)/.exec(importer)?.[1];
      if (root === undefined) return null;
      return this.resolve(join(root, "src", source.slice(2)), importer, { skipSelf: true });
    },
  };
}

export default defineConfig({
  plugins: [exampleAlias()],
  test: {
    include: [
      "packages/**/tests/**/*.test.ts",
      "packages/**/tests/**/*.test.tsx",
      "examples/**/tests/**/*.test.ts",
      "examples/**/tests/**/*.test.tsx",
      "reference/**/tests/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**"],
    environmentMatchGlobs: [
      ["packages/ui/react/**", "jsdom"],
      ["packages/ui/mock/**", "jsdom"],
      ["examples/**", "jsdom"],
    ],
    setupFiles: ["./packages/ui/react/tests/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/**/src/**"],
      exclude: ["**/*.d.ts", "**/index.ts"],
    },
  },
});
