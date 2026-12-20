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

function invoke(args: string[], cwd: string): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [BIN, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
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

describe("the command surface", () => {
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

describe("delegation", () => {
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
    // The system temp directory, not the repository: Node resolves by
    // walking up, so anywhere inside this repo finds the real package
    // and this path could never be reached.
    const { tmpdir } = await import("node:os");
    const { writeFileSync } = await import("node:fs");
    const dir = mkdtempSync(join(tmpdir(), "suku-bare-"));
    temporary.push(dir);
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "bare" }));

    const result = invoke(["build"], dir);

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
