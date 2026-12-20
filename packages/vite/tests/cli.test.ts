import { afterAll, describe, expect, it, vi } from "vitest";

import { buildSuku } from "../src/build.js";
import { parseArgs, run, startPreview } from "../src/cli.js";
import { cleanupTemp, copyFixture } from "./helpers.js";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

afterAll(cleanupTemp);

/** A project with a config file, since the CLI loads one from disk. */
function project(config = `name: "fixture-app"`): string {
  const root = copyFixture();
  writeFileSync(
    join(root, "suku.config.ts"),
    `import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";\n` +
      `export default defineSukuConfig({ ${config} });\n`,
  );
  return root;
}

async function capture(argv: string[]): Promise<{ code: number; out: string }> {
  const lines: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((...args) => {
    lines.push(args.join(" "));
  });
  const error = vi.spyOn(console, "error").mockImplementation((...args) => {
    lines.push(args.join(" "));
  });

  try {
    const code = await run(argv);
    return { code, out: lines.join("\n") };
  } finally {
    log.mockRestore();
    error.mockRestore();
  }
}

describe("parseArgs", () => {
  it("reads a command and a subcommand", () => {
    expect(parseArgs(["mock", "check"])).toMatchObject({
      command: "mock",
      sub: "check",
    });
  });

  it("reads a flag with a value, in either spelling", () => {
    expect(parseArgs(["dev", "--scenario", "empty"]).flags["scenario"]).toBe("empty");
    expect(parseArgs(["dev", "--scenario=empty"]).flags["scenario"]).toBe("empty");
  });

  /** `--mock --scenario x` must not read `--scenario` as the value. */
  it("does not let a flag swallow the next flag", () => {
    const { flags } = parseArgs(["dev", "--mock", "--scenario", "empty"]);
    expect(flags["mock"]).toBe(true);
    expect(flags["scenario"]).toBe("empty");
  });

  it("reads --no-mock as its own flag", () => {
    expect(parseArgs(["dev", "--no-mock"]).flags["no-mock"]).toBe(true);
  });

  it("defaults to help", () => {
    expect(parseArgs([]).command).toBe("help");
  });
});

describe("suku help", () => {
  it("lists every command", async () => {
    const { code, out } = await capture([]);
    expect(code).toBe(0);
    for (const command of ["dev", "build", "preview", "entries", "mock check", "mock status"]) {
      expect(out).toContain(command);
    }
  });

  it("reports an unknown command without a stack trace", async () => {
    const { code, out } = await capture(["frobnicate"]);
    expect(code).toBe(1);
    expect(out).toContain('Unknown command "frobnicate"');
  });
});

describe("suku entries", () => {
  it("lists entries with their URIs and fixture coverage", async () => {
    const { code, out } = await capture(["entries", "--root", project()]);

    expect(code).toBe(0);
    expect(out).toContain("projects");
    expect(out).toContain("ui://fixture-app/projects");
    expect(out).toContain("src/tools/projects/index.ts");
  }, 60_000);
});

describe("suku mock status", () => {
  it("reports each value and where it came from", async () => {
    const { code, out } = await capture(["mock", "status", "--root", project()]);

    expect(code).toBe(0);
    expect(out).toMatch(/transport\s+mock/);
    expect(out).toMatch(/scenario\s+\(default\)/);
    expect(out).toMatch(/strict\s+true/);
  }, 60_000);

  it("shows a CLI flag as the source when one is given", async () => {
    const { out } = await capture(["mock", "status", "--no-mock", "--root", project()]);
    expect(out).toMatch(/transport\s+bridge\s+cli/);
  }, 60_000);
});

describe("suku mock check", () => {
  it("reports fixtures, scenarios and call sites", async () => {
    const { code, out } = await capture(["mock", "check", "--root", project()]);

    expect(code).toBe(0);
    expect(out).toContain("get_projects");
    expect(out).toContain("empty");
  }, 60_000);

  it("fails when a called tool has no fixture", async () => {
    const root = project();
    // analytics calls get_analytics; remove its fixture.
    writeFileSync(
      join(root, "src/mocks/index.ts"),
      `import { defineMocks } from "@code4mk-dev/mcp-suku-mock";\n` +
        `export default defineMocks({ tools: { get_projects: {} } });\n`,
    );
    writeFileSync(
      join(root, "src/tools/analytics/index.ts"),
      `import { useMcpTool } from "@code4mk-dev/mcp-suku-react";\n` +
        `export const x = () => useMcpTool("get_analytics");\n`,
    );

    const { code, out } = await capture(["mock", "check", "--root", root]);
    expect(code).toBe(1);
    expect(out).toContain("missing");
    expect(out).toContain("get_analytics");
  }, 60_000);

  it("names a configured fixtures path that does not exist", async () => {
    const root = project(`name: "fixture-app", mock: { fixtures: "./nope.ts" }`);
    const { code, out } = await capture(["mock", "check", "--root", root]);

    expect(code).toBe(1);
    expect(out).toContain("./nope.ts");
    expect(out).toContain("does not exist");
    // And it says how to get discovery back.
    expect(out).toContain("discover fixtures");
  }, 60_000);

  it("explains how to add fixtures when a project has none", async () => {
    const root = project();
    rmSync(join(root, "src/mocks"), { recursive: true, force: true });

    const { code, out } = await capture(["mock", "check", "--root", root]);
    expect(code).toBe(1);
    expect(out).toContain("No fixture modules found");
  }, 60_000);
});

describe("configuration errors", () => {
  it("says what to create when there is no config", async () => {
    const { code, out } = await capture(["entries", "--root", copyFixture()]);
    expect(code).toBe(1);
    expect(out).toContain("No suku.config.ts");
    expect(out).toContain("defineSukuConfig");
  }, 60_000);
});

describe("suku preview", () => {
  /**
   * Vite serves `root` + `build.outDir`. Pointing the root at the output
   * directory made it look for dist/dist and serve nothing, which only
   * showed up as a 404 on every URL the command had just printed.
   */
  it("serves the built output at the URLs it prints", async () => {
    const root = project();
    await buildSuku({ config: { name: "fixture-app" }, root, logger: () => undefined });

    const server = await startPreview(root, { port: 0 });
    try {
      for (const [id, url] of Object.entries(server.urls)) {
        const response = await fetch(url);
        expect(response.status, id).toBe(200);
        expect(await response.text(), id).toContain('<div id="root">');
      }
      // The manifest is served too, so a deploy can fetch it.
      expect((await fetch(`${server.origin}/suku-manifest.json`)).status).toBe(200);
    } finally {
      await server.close();
    }
  }, 120_000);

  it("says what to do when nothing has been built", async () => {
    const { code, out } = await capture(["preview", "--root", project()]);
    expect(code).toBe(1);
    expect(out).toMatch(/manifest|build/i);
  }, 60_000);
});
