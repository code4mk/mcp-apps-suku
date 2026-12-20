import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SukuBuildError } from "../src/build.js";
import type { AssetRef } from "../src/assets.js";
import { validateManifest, type SukuManifest } from "../src/manifest.js";
import { validateOutput } from "../src/validate.js";
import {
  DB_SECRET,
  FIXTURE_SECRET,
  allText,
  buildFixture,
  cleanupTemp,
  copyFixture,
  read,
  walk,
} from "./helpers.js";

type Built = Awaited<ReturnType<typeof buildFixture>>;

let built: Built;

beforeAll(async () => {
  built = await buildFixture();
}, 120_000);

afterAll(cleanupTemp);

describe("per-tool output", () => {
  it("discovers every entry under src/tools", () => {
    expect(Object.keys(built.manifest.entries).sort()).toEqual([
      "analytics",
      "projects",
      "tickets",
    ]);
  });

  it("emits one self-contained directory per tool", () => {
    for (const id of ["analytics", "projects", "tickets"]) {
      expect(existsSync(join(built.outDir, "apps", id, "index.html")), id).toBe(true);
    }
  });

  it("generates the entry document, so a consumer writes no HTML", () => {
    const html = read(built.outDir, "apps/projects/index.html");
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('<div id="root">');
    expect(html).toContain("<title>projects</title>");
  });

  /** The guarantee the whole per-tool design exists to provide. */
  it("leaves a tool working when every other directory is deleted", async () => {
    // Its own build: this test destroys the output it inspects.
    const fresh = await buildFixture();
    for (const id of ["analytics", "tickets"]) {
      rmSync(join(fresh.outDir, "apps", id), { recursive: true, force: true });
    }

    const html = read(fresh.outDir, "apps/projects/index.html");
    const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)];
    expect(references.length).toBeGreaterThan(0);

    for (const reference of references) {
      const url = reference[1];
      if (!url || /^[a-z]+:/i.test(url)) continue;
      expect(
        existsSync(join(fresh.outDir, "apps/projects", url.replace(/^\.\//, ""))),
        url,
      ).toBe(true);
    }
  }, 120_000);

  it("references only files inside its own directory", async () => {
    const fresh = await buildFixture();
    for (const [id, entry] of Object.entries(fresh.manifest.entries)) {
      const html = read(fresh.outDir, entry.file);
      expect(html, id).not.toMatch(/(?:src|href)="\.\.\//);
      expect(html, id).not.toMatch(/(?:src|href)="\//);
      for (const other of Object.keys(fresh.manifest.entries)) {
        if (other !== id) expect(html, `${id} -> ${other}`).not.toContain(`apps/${other}`);
      }
    }
  }, 120_000);

  it("content-hashes asset filenames", async () => {
    const fresh = await buildFixture();
    const assets = fresh.manifest.entries["projects"]?.assets ?? [];
    expect(assets.length).toBeGreaterThan(0);
    for (const asset of assets) {
      expect(asset.path).toMatch(/-[A-Za-z0-9_-]{8}\.(js|css)$/);
    }
  }, 120_000);

  /**
   * Separate builds have no common graph, so nothing can be hoisted.
   *
   * Two tools may share an asset *filename*: content hashing gives
   * identical bytes an identical name. That is duplication working as
   * designed, not sharing — so the check is that every asset physically
   * lives inside the tool that lists it.
   */
  it("emits no chunk shared across tools", async () => {
    const fresh = await buildFixture();

    for (const [id, entry] of Object.entries(fresh.manifest.entries)) {
      for (const asset of entry.assets) {
        expect(asset.path.startsWith(`${entry.dir}/`), `${id}: ${asset.path}`).toBe(true);
        expect(existsSync(join(fresh.outDir, asset.path)), asset.path).toBe(true);
      }
    }

    // Nothing but the per-tool directories may exist under apps/.
    const dirs = readdirSync(join(fresh.outDir, "apps"));
    expect(dirs.sort()).toEqual(Object.keys(fresh.manifest.entries).sort());
  }, 120_000);

  /** A tool must be cacheable and invalidatable on its own. */
  it("leaves other tools' hashes unchanged when one tool changes", async () => {
    const before = await buildFixture();
    // Rebuild from the same copy, so only the edit differs.
    const source = join(before.root, "src/tools/analytics/index.ts");
    const original = readFileSync(source, "utf8");

    try {
      // A side effect, not an unused export: an export with no consumer
      // is tree-shaken, leaving the bundle genuinely identical.
      writeFileSync(source, `${original}\ndocument.title = "changed-marker";\n`);
      const after = await buildFixture({}, { root: before.root });

      expect(after.manifest.entries["analytics"]?.assets).not.toEqual(
        before.manifest.entries["analytics"]?.assets,
      );
      for (const id of ["projects", "tickets"]) {
        expect(after.manifest.entries[id]?.assets, id).toEqual(
          before.manifest.entries[id]?.assets,
        );
      }
    } finally {
      writeFileSync(source, original);
    }
  }, 120_000);

  it("compiles a shared component into each tool's own bundle", async () => {
    const fresh = await buildFixture();
    for (const id of ["projects", "analytics"]) {
      const entry = fresh.manifest.entries[id];
      const scripts = (entry?.assets ?? []).filter((a) => a.type === "script");
      const code = scripts.map((a) => read(fresh.outDir, a.path)).join("");
      expect(code, id).toContain("shared-card-component");
    }
  }, 120_000);
});

describe("manifest", () => {
  it("is schema-valid at version 1", () => {
    expect(validateManifest(built.manifest)).toEqual([]);
    expect(built.manifest.version).toBe(1);
  });

  it("records identity, format and strategy", () => {
    expect(built.manifest.app).toBe("fixture-app");
    expect(built.manifest.format).toBe("independent");
    expect(built.manifest.assetBaseUrl).toBeNull();
    expect(built.manifest.mock).toBeUndefined();
  });

  it("uses relative paths only", () => {
    const text = read(built.outDir, "suku-manifest.json");
    expect(text).not.toContain(built.outDir);
    expect(text).not.toMatch(/"(?:dir|file|path)": "\//);
  });

  it("gives every entry a unique resource URI", () => {
    const uris = Object.values(built.manifest.entries).map((e) => e.resourceUri);
    expect(new Set(uris).size).toBe(uris.length);
    expect(built.manifest.entries["projects"]?.resourceUri).toBe(
      "ui://fixture-app/projects",
    );
  });

  /** A server inlines in manifest order, so it must match the document. */
  it("lists assets in load order, with types", () => {
    const entry = built.manifest.entries["projects"];
    const html = read(built.outDir, entry?.file ?? "");
    const positions = (entry?.assets ?? []).map((asset) =>
      html.indexOf(asset.path.split("/").pop() ?? ""),
    );

    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions]).toEqual([...positions].sort((a, b) => a - b));
    expect(entry?.assets.some((a) => a.type === "style")).toBe(true);
    expect(entry?.assets.some((a) => a.type === "script")).toBe(true);
  });

  it("lists nothing for an entry with no assets beyond its script", () => {
    const tickets = built.manifest.entries["tickets"];
    expect(tickets?.assets.every((a) => a.type === "script")).toBe(true);
  });

  it("is byte-identical across identical builds", async () => {
    const a = await buildFixture();
    const b = await buildFixture();
    expect(read(a.outDir, "suku-manifest.json")).toBe(read(b.outDir, "suku-manifest.json"));
  }, 120_000);

  /** A server must not need to scan directories to serve an entry. */
  it("is enough on its own to build a working document", () => {
    const entry = built.manifest.entries["projects"];
    let html = read(built.outDir, entry?.file ?? "");

    for (const asset of entry?.assets ?? []) {
      const contents = read(built.outDir, asset.path);
      const name = asset.path.split("/").pop() ?? "";
      expect(contents.length).toBeGreaterThan(0);
      html = html.replace(
        new RegExp(`<(script|link)[^>]*${name}[^>]*>(?:</script>)?`),
        asset.type === "script" ? "<script>INLINED</script>" : "<style>INLINED</style>",
      );
    }

    expect(html).not.toContain("assets/");
    expect(html).toContain("INLINED");
  });
});

describe("mock and environment exclusion", () => {
  it("puts no mock code in production output", () => {
    expect(allText(built.outDir)).not.toContain("@code4mk-dev/mcp-suku-mock");
  });

  it("puts no fixture data in any emitted file", () => {
    expect(allText(built.outDir)).not.toContain(FIXTURE_SECRET);
  });

  /** Built output is readable by anyone who can read the resource. */
  it("puts no unrelated .env value in any emitted file", () => {
    expect(allText(built.outDir)).not.toContain(DB_SECRET);
    expect(allText(built.outDir)).not.toContain("DATABASE_URL");
  });

  it("walks the whole tree, not just the documents", () => {
    const files = walk(built.outDir);
    expect(files.filter((f) => f.endsWith(".js")).length).toBeGreaterThan(0);
    expect(files.filter((f) => f.endsWith(".css")).length).toBeGreaterThan(0);
  });

  /**
   * The define must be a literal, not a runtime lookup: a branch guarded
   * by it has to disappear, taking whatever it referenced with it.
   */
  it("eliminates a branch guarded by import.meta.env.SUKU_MOCK", () => {
    expect(allText(built.outDir)).not.toContain("DEAD_BRANCH_MARKER_7f3a");
  });
});

describe("failure reporting", () => {
  it("rejects an entry whose source is missing, before building anything", async () => {
    await expect(
      buildFixture({
        entries: { projects: "src/tools/projects/index.ts", gone: "src/gone/index.ts" },
      }),
    ).rejects.toThrow(/does not exist/);
  });

  /**
   * With parallel builds the first rejection is a race, so every failing
   * entry is named rather than whichever lost it.
   */
  it("names every entry that failed, and still fails the command", async () => {
    const error = await buildFixture({
      entries: {
        ok: "src/tools/tickets/index.ts",
        bad: "src/bad/index.ts",
        bad2: "src/bad2/index.ts",
      },
    }).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(SukuBuildError);
    const failures = (error as SukuBuildError).failures.map((f) => f.id).sort();
    expect(failures).toEqual(["bad", "bad2"]);
    expect((error as Error).message).toContain("2 of 3 entries failed");
  }, 120_000);

  /** Fixtures are committed source and may hold data never meant to ship. */
  it("fails the build when a fixture is imported from a production entry", async () => {
    const error = await buildFixture({
      entries: { leaky: "src/leaky/index.ts" },
    }).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(SukuBuildError);
    expect((error as Error).message).toMatch(/looks like a fixture module/);
  }, 120_000);

  it("fails the build when the mock package is imported from a production entry", async () => {
    const error = await buildFixture({
      entries: { mockuser: "src/mockuser/index.ts" },
    }).catch((cause: unknown) => cause);

    expect(error).toBeInstanceOf(SukuBuildError);
    expect((error as Error).message).toContain("@code4mk-dev/mcp-suku-mock");
    // The message must name the fix, not just the problem.
    expect((error as Error).message).toContain("virtual:suku/runtime");
  }, 120_000);

  it("allows both in a mock build", async () => {
    await expect(
      buildFixture({ entries: { leaky: "src/leaky/index.ts" } }, { mock: true }),
    ).resolves.toBeDefined();
  }, 120_000);
});

describe("validation", () => {
  it("passes on a correct build", () => {
    const report = validateOutput(built.manifest, built.outDir);
    expect(report.issues).toEqual([]);
    expect(report.ok).toBe(true);
  });

  /** Rewrite one entry's assets on a deep copy of the manifest. */
  function withAssets(assets: AssetRef[]): SukuManifest {
    const copy = structuredClone(built.manifest) as unknown as {
      entries: Record<string, { assets: AssetRef[] }>;
    };
    const entry = copy.entries["projects"];
    if (entry) entry.assets = assets;
    return copy as unknown as SukuManifest;
  }

  it("catches a missing asset", () => {
    const existing = [...(built.manifest.entries["projects"]?.assets ?? [])];
    const report = validateOutput(
      withAssets([...existing, { path: "apps/projects/assets/ghost.js", type: "script" }]),
      built.outDir,
    );

    expect(report.ok).toBe(false);
    expect(report.issues.some((issue) => /ghost\.js/.test(issue.message))).toBe(true);
  });

  /** An asset outside the directory would couple two tools. */
  it("catches an asset outside its entry directory", () => {
    const report = validateOutput(
      withAssets([{ path: "apps/analytics/assets/other.js", type: "script" }]),
      built.outDir,
    );

    expect(report.ok).toBe(false);
    expect(report.issues.some((issue) => /outside/.test(issue.message))).toBe(true);
  });
});

/**
 * The build output does not have to sit inside the project.
 *
 * A common layout keeps the MCP server and its UI apart:
 *
 *   kamal-mcp/
 *   ├── mcp-server/
 *   │   └── ui/          <- the build lands here
 *   └── mcp-apps/        <- the Suku project
 *
 * `build.outDir` is resolved against the project root, so a relative
 * path climbs out of it. The server then reads the manifest from
 * wherever it was told to write it.
 */
describe("build.outDir outside the project", () => {
  it("writes into a sibling directory and leaves its other files alone", async () => {
    const project = copyFixture();
    // The sibling the build will actually write to: ../mcp-server/ui
    // relative to the project, which is where outDir resolves.
    const ui = join(project, "..", "mcp-server", "ui");
    mkdirSync(ui, { recursive: true });

    // Something the server owns, which the build must not remove.
    const handwritten = join(ui, "README.md");
    writeFileSync(handwritten, "served by the MCP server");

    try {
      await buildFixture(
        { build: { outDir: join("..", "mcp-server", "ui") } },
        { root: project },
      );

      const manifestPath = join(ui, "suku-manifest.json");
      expect(existsSync(manifestPath)).toBe(true);

      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as SukuManifest;
      expect(Object.keys(manifest.entries).length).toBeGreaterThan(0);
      for (const entry of Object.values(manifest.entries)) {
        expect(existsSync(join(ui, entry.file))).toBe(true);
      }

      // emptyOutDir is scoped to each entry's own directory, so a
      // directory shared with the server keeps everything else in it.
      expect(readFileSync(handwritten, "utf8")).toBe("served by the MCP server");
    } finally {
      rmSync(join(project, "..", "mcp-server"), { recursive: true, force: true });
    }
  }, 120_000);
});
