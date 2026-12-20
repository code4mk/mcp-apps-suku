import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { DELEGATED, parseArgs, run } from "../src/cli.js";
import { createProject } from "../src/create.js";

const ROOT = resolve(process.cwd());
const BIN = resolve(ROOT, "packages/cli/bin/suku.mjs");
const temporary: string[] = [];

/** Inside the repository, so Node can resolve the Suku packages. */
function scratch(): string {
  const dir = mkdtempSync(join(ROOT, "node_modules", ".suku-cli-"));
  temporary.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function invoke(
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [BIN, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, ...env },
    });
    return { status: 0, out };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: failure.status ?? 1,
      out: `${failure.stdout ?? ""}${failure.stderr ?? ""}`,
    };
  }
}

const BUILT = existsSync(resolve(ROOT, "packages/cli/dist/cli.js"));

/**
 * These tests spawn the real `suku` binary, which runs dist/cli.js.
 *
 * Turbo's `^build` builds a package's *upstream* dependencies only, and
 * nothing depends on packages/cli — so `pnpm test` before `pnpm build`
 * left this package unbuilt while every other one was fine. The whole
 * file then failed with "this package has not been built", ten times
 * over, saying nothing about the cause. This says it once.
 */
describe.runIf(process.env["CI"])("prerequisites", () => {
  it("has the cli package built", () => {
    expect(BUILT, "packages/cli/dist/cli.js — run pnpm build before the tests").toBe(true);
  });
});

describe("parseArgs", () => {
  it("reads a command and a sub-command", () => {
    expect(parseArgs(["mock", "check"])).toMatchObject({ command: "mock", sub: "check" });
  });

  it("takes the token after a flag as its value", () => {
    expect(parseArgs(["create", "app", "--template", "dashboard"]).flags).toEqual({
      template: "dashboard",
    });
  });

  it("treats a flag followed by another flag as boolean", () => {
    expect(parseArgs(["create", "app", "--force", "--list"]).flags).toEqual({
      force: true,
      list: true,
    });
  });

  it("defaults to help with no arguments", () => {
    expect(parseArgs([]).command).toBe("help");
  });
});

describe.skipIf(!BUILT)("the command surface", () => {
  it("prints usage and exits 0 for help", () => {
    const result = invoke(["help"], ROOT);

    expect(result.status).toBe(0);
    expect(result.out).toContain("suku create");
    expect(result.out).toContain("suku dev");
  });

  it("prints a version", () => {
    const result = invoke(["--version"], ROOT);

    expect(result.status).toBe(0);
    expect(result.out.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("lists templates", () => {
    const result = invoke(["create", "--list"], ROOT);

    expect(result.status).toBe(0);
    expect(result.out).toContain("basic");
    expect(result.out).toContain("dashboard");
  });

  it("fails usefully when create has no directory", () => {
    const result = invoke(["create"], ROOT);

    expect(result.status).toBe(1);
    expect(result.out).toContain("needs a directory");
  });

  it("rejects an unknown command", () => {
    const result = invoke(["frobnicate"], ROOT);

    expect(result.status).toBe(1);
    expect(result.out).toContain('Unknown command "frobnicate"');
  });
});

/**
 * `suku create` asks for what it was not told — but only when somebody
 * is there to answer. Every case below runs with stdin not a terminal,
 * which is how CI, a pipe, and this suite all see it. A prompt here
 * would not fail; it would hang until the timeout, which is far worse.
 */
describe.skipIf(!BUILT)("prompting", () => {
  it("fails fast instead of asking when there is no terminal", () => {
    const result = invoke(["create"], ROOT);

    expect(result.status).toBe(1);
    expect(result.out).toContain("needs a directory");
  });

  it("does not ask for a template it was given", () => {
    const dir = join(scratch(), "app");

    const result = invoke(["create", dir, "--template", "mock-only"], ROOT);

    expect(result.status).toBe(0);
    expect(result.out).toContain("mock-only");
    expect(result.out).not.toContain("Which template?");
  });

  it("takes the default template when it cannot ask", () => {
    const dir = join(scratch(), "app");

    const result = invoke(["create", dir], ROOT);

    expect(result.status).toBe(0);
    // Spelled out rather than read from the manifest: this is the CLI's
    // end of the contract, and should fail if the default ever moves.
    expect(result.out).toContain("multi-tool");
  });

  /** --yes must suppress prompts even where a terminal exists. */
  it("accepts --yes", () => {
    const dir = join(scratch(), "app");

    const result = invoke(["create", dir, "--yes"], ROOT);

    expect(result.status).toBe(0);
    expect(existsSync(join(dir, "package.json"))).toBe(true);
  });

  /**
   * With no terminal the refusal stands: asking is an improvement on
   * failing only when the question can be answered.
   */
  it("still refuses a non-empty directory", async () => {
    const dir = scratch();
    const { writeFileSync } = await import("node:fs");
    writeFileSync(join(dir, "occupied.txt"), "mine");

    const result = invoke(["create", dir], ROOT);

    expect(result.status).toBe(1);
    expect(result.out).toContain("not empty");
    expect(result.out).toContain("--force");
  });

  it("documents that it asks", () => {
    const result = invoke(["help"], ROOT);

    expect(result.out).toContain("asks");
    expect(result.out).toContain("--yes");
  });
});

describe.skipIf(!BUILT)("delegation", () => {
  /**
   * Project commands must run the build system the *project* installed.
   *
   * A global CLI carrying its own copy would decide how every project
   * on the machine builds, and upgrading the CLI would quietly change
   * the output of a project that pinned a version deliberately.
   */
  it("hands every project command to the project's build package", () => {
    expect([...DELEGATED].sort()).toEqual(["build", "dev", "entries", "mock", "preview"]);
  });

  it("runs a delegated command in a scaffolded project", () => {
    const dir = join(scratch(), "app");
    createProject({ target: dir, template: "basic" });

    const result = invoke(["entries"], dir);

    expect(result.status).toBe(0);
    expect(result.out).toContain("greeting");
    expect(result.out).toContain("ui://");
  });

  /**
   * The message has to say what to install and offer the other way out.
   * "Cannot find module" would be true and useless.
   */
  it("explains itself when the build package is absent", async () => {
    const { tmpdir } = await import("node:os");
    const { writeFileSync } = await import("node:fs");
    const dir = mkdtempSync(join(tmpdir(), "suku-bare-"));
    temporary.push(dir);
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "bare" }));

    // NODE_PATH has to be cleared, not just avoided by choosing a
    // directory outside the repository. Vitest sets it to pnpm's flat
    // store for its children, which makes every workspace package
    // resolvable from anywhere on the filesystem — so "not installed"
    // cannot be simulated by location alone, and a test that tries
    // quietly asserts nothing.
    const result = invoke(["build"], dir, { NODE_PATH: "" });

    expect(result.status).toBe(1);
    expect(result.out).toContain("@code4mk-dev/mcp-suku-vite");
    expect(result.out).toContain("pnpm add -D");
    expect(result.out).toContain("suku create");
  });

  it("returns the delegated command's own exit code", () => {
    const dir = join(scratch(), "app");
    createProject({ target: dir, template: "basic" });

    // No such scenario, so the build system itself should object.
    const result = invoke(["mock", "nonsense"], dir);

    expect(result.status).not.toBe(0);
  });
});

describe("run()", () => {
  it("resolves 0 for help without touching the filesystem", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await expect(run(["help"])).resolves.toBe(0);

    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("creates a project through run()", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const dir = join(scratch(), "via-run");

    await expect(run(["create", dir])).resolves.toBe(0);

    expect(existsSync(join(dir, "package.json"))).toBe(true);
    log.mockRestore();
  });
});
