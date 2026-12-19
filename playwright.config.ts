import { defineConfig } from "@playwright/test";

/**
 * Browser tests.
 *
 * Everything else in this repo asserts structure: that a reference
 * resolves, that a manifest lists an asset. These assert that a real
 * browser renders the result, which is the only check that covers the
 * gap between "the files are right" and "the UI appears".
 */
export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: process.env["CI"] ? "line" : "list",
  use: { headless: true },
});
