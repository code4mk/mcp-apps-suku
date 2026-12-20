// @ts-check
import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.turbo/**",
      "**/coverage/**",
      // Scratch projects a test writes. An interrupted run leaves them
      // behind, and they contain deliberately invalid source — lint
      // should not fail because a test was cancelled.
      "**/tests/.tmp/**",
      // Scaffolding sources, generated from the examples. They are
      // linted where they are maintained, in examples/.
      "packages/cli/templates/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  // Package boundaries: core must not depend on React or on the mock package.
  // See docs/suku-spec.md section 22.
  // Build and maintenance scripts run in Node, not the browser.
  // Invalid on purpose: fixtures that must fail to build.
  {
    ignores: ["packages/vite/tests/fixture/src/bad/**", "packages/vite/tests/fixture/src/bad2/**"],
  },
  {
    files: ["scripts/**/*.mjs", "packages/*/bin/*.mjs"],
    languageOptions: {
      globals: { console: "readonly", process: "readonly", URL: "readonly" },
    },
  },
  {
    files: ["packages/ui/core/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message: "mcp-suku-core must not depend on React." },
            { name: "react-dom", message: "mcp-suku-core must not depend on React." },
            {
              name: "@code4mk-dev/mcp-suku-mock",
              message: "Production packages must not import the mock layer.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/ui/react/src/**", "packages/vite/src/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@code4mk-dev/mcp-suku-mock",
              message: "Production packages must not import the mock layer.",
            },
          ],
        },
      ],
    },
  },
);
