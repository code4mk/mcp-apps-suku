import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { cleanupTemp, copyFixture } from "./helpers.js";

const CLI = resolve(process.cwd(), "packages/vite/dist/cli.js");
const BUILT = existsSync(CLI);

afterAll(cleanupTemp);

/**
 * The CLI as a real process.
 *
 * Every other CLI test imports `run()` and calls it, which cannot see
 * the failure this file exists for: re-exporting the CLI from the
 * package index made a project's `suku.config.ts` import re-enter
 * `cli.js` while its top-level await was still pending. ESM deadlocks
 * rather than erroring, so the process exited 13 having printed
 * nothing — and every in-process test still passed.
 */
describe.runIf(process.env["CI"])("binary prerequisites", () => {
  it("has the vite package built", () => {
    expect(BUILT, `${CLI} — run pnpm build before the tests`).toBe(true);
  });
});

function project(): string {
  const root = copyFixture();
  writeFileSync(
    join(root, "suku.config.ts"),
    `import { defineSukuConfig } from "@code4mk/mcp-suku-vite";\n` +
      `export default defineSukuConfig({ name: "fixture-app" });\n`,
  );
  return root;
}

function runCli(root: string, args: string[]): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [CLI, ...args], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: 0, out };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: failure.status ?? -1,
      out: `${failure.stdout ?? ""}${failure.stderr ?? ""}`,
    };
  }
}

describe.skipIf(!BUILT)("the suku binary", () => {
  /**
   * The config imports `defineSukuConfig` from the package index, so
   * this is the path that deadlocked. Exit 13 is Node's "top-level await
   * never settled", which is why the assertion names it.
   */
  it("loads a config that imports the package, as a real process", () => {
    const { status, out } = runCli(project(), ["entries"]);

    expect(status, `exit 13 means a top-level await deadlock. Output: ${out}`).toBe(0);
    expect(out).toContain("projects");
    expect(out).toContain("ui://fixture-app/projects");
  }, 120_000);

  it("prints usage and exits cleanly with no arguments", () => {
    const { status, out } = runCli(project(), []);

    expect(status).toBe(0);
    expect(out).toContain("suku dev");
  }, 60_000);

  it("reports a bad command without hanging", () => {
    const { status, out } = runCli(project(), ["frobnicate"]);

    expect(status).toBe(1);
    expect(out).toContain("Unknown command");
  }, 60_000);

  it("resolves mock settings as a real process", () => {
    const { status, out } = runCli(project(), ["mock", "status"]);

    expect(status).toBe(0);
    expect(out).toMatch(/transport\s+mock/);
  }, 120_000);
});
