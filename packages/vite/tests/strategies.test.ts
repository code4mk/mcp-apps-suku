import { afterAll, describe, expect, it } from "vitest";

import { SukuBuildError } from "../src/build.js";
import { subresourceIntegrity } from "../src/assets.js";
import { validateManifest } from "../src/manifest.js";
import { validateOutput } from "../src/validate.js";
import {
  DB_SECRET,
  FIXTURE_SECRET,
  allText,
  buildFixture,
  cleanupTemp,
  read,
} from "./helpers.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";

afterAll(cleanupTemp);

const CDN = "https://cdn.example.com/fixture-app/";

describe("Strategy A — assetBaseUrl", () => {
  it("rewrites asset references to absolute URLs under the entry", async () => {
    const built = await buildFixture({ build: { assetBaseUrl: CDN } });
    const html = read(built.outDir, "apps/projects/index.html");

    expect(html).toContain(`${CDN}projects/assets/`);
    expect(html).not.toMatch(/src="\.\/assets/);
    expect(built.manifest.assetBaseUrl).toBe(CDN);
  }, 120_000);

  it("still records repository-relative paths in the manifest", async () => {
    const built = await buildFixture({ build: { assetBaseUrl: CDN } });
    for (const entry of Object.values(built.manifest.entries)) {
      for (const asset of entry.assets) {
        expect(asset.path.startsWith(`${entry.dir}/`)).toBe(true);
        expect(asset.path).not.toContain("https://");
      }
    }
    expect(validateManifest(built.manifest)).toEqual([]);
  }, 120_000);

  /**
   * Remote executable code without SRI turns a CDN compromise into code
   * execution inside the host, so Strategy A opts in by default.
   */
  it("defaults integrity on and emits a hash per remote asset", async () => {
    const built = await buildFixture({ build: { assetBaseUrl: CDN } });
    const html = read(built.outDir, "apps/projects/index.html");

    for (const asset of built.manifest.entries["projects"]?.assets ?? []) {
      expect(asset.integrity, asset.path).toMatch(/^sha384-/);
      expect(html).toContain(asset.integrity ?? "");
    }
    // A cross-origin module script must be readable for SRI to be checked.
    expect(html).toContain('crossorigin="anonymous"');
  }, 120_000);

  it("emits a hash that matches the file on disk", async () => {
    const built = await buildFixture({ build: { assetBaseUrl: CDN } });
    for (const asset of built.manifest.entries["projects"]?.assets ?? []) {
      expect(asset.integrity).toBe(
        subresourceIntegrity(readFileSync(join(built.outDir, asset.path))),
      );
    }
  }, 120_000);

  it("can be turned off explicitly", async () => {
    const built = await buildFixture({
      build: { assetBaseUrl: CDN, integrity: false },
    });
    for (const asset of built.manifest.entries["projects"]?.assets ?? []) {
      expect(asset.integrity).toBeUndefined();
    }
  }, 120_000);

  it("passes output validation with remote references", async () => {
    const built = await buildFixture({ build: { assetBaseUrl: CDN } });
    expect(validateOutput(built.manifest, built.outDir).issues).toEqual([]);
  }, 120_000);

  it("reports the strategy and its deployment requirements", async () => {
    const lines: string[] = [];
    await buildFixture(
      { build: { assetBaseUrl: CDN } },
      { validate: true, logger: (m) => lines.push(m) },
    );
    const output = lines.join("\n");

    expect(output).toContain("Strategy: A");
    expect(output).toContain("CORS");
    expect(output).toContain("Publish assets before registering HTML");
  }, 120_000);
});

describe("Strategy B — serve-time inlining (default)", () => {
  it("emits separate files with relative references", async () => {
    const built = await buildFixture();
    const html = read(built.outDir, "apps/projects/index.html");

    expect(built.manifest.assetBaseUrl).toBeNull();
    expect(html).toMatch(/(?:src|href)="\.\/assets\//);
    expect((built.manifest.entries["projects"]?.assets ?? []).length).toBeGreaterThan(0);
  }, 120_000);

  it("reports the strategy", async () => {
    const lines: string[] = [];
    await buildFixture({}, { validate: true, logger: (m) => lines.push(m) });
    expect(lines.join("\n")).toContain("Strategy: B");
  }, 120_000);
});

describe("format: singlefile", () => {
  it("yields one self-contained document per tool", async () => {
    const built = await buildFixture({ build: { format: "singlefile" } });

    for (const [id, entry] of Object.entries(built.manifest.entries)) {
      const html = read(built.outDir, entry.file);
      expect(html, id).not.toMatch(/(?:src|href)="[^"]*assets\//);
      expect(html, id).toContain("<script type=\"module\">");
      // Nothing left to load, so nothing left to list.
      expect(entry.assets, id).toEqual([]);
    }
  }, 120_000);

  it("keeps per-tool independence", async () => {
    const built = await buildFixture({ build: { format: "singlefile" } });
    expect(Object.keys(built.manifest.entries).length).toBe(3);
    expect(built.manifest.format).toBe("singlefile");
  }, 120_000);

  it("inlines the stylesheet too", async () => {
    const built = await buildFixture({ build: { format: "singlefile" } });
    expect(read(built.outDir, "apps/projects/index.html")).toContain("<style>");
  }, 120_000);

  it("refuses to combine with assetBaseUrl", async () => {
    await expect(
      buildFixture({ build: { format: "singlefile", assetBaseUrl: CDN } }),
    ).rejects.toThrow(/conflict/);
  });
});

describe("static mock deploy", () => {
  it("builds a fixture-driven bundle and flags the manifest", async () => {
    const built = await buildFixture({}, { mock: true });

    expect(built.manifest.mock).toBe(true);
    expect(allText(built.outDir)).toContain(FIXTURE_SECRET);
  }, 120_000);

  it("prints a prominent warning", async () => {
    const lines: string[] = [];
    await buildFixture({}, { mock: true, logger: (m) => lines.push(m) });
    expect(lines.join("\n")).toMatch(/WARNING/);
    expect(lines.join("\n")).toMatch(/not a production/i);
  }, 120_000);

  it("refuses --validate, which it cannot pass", async () => {
    await expect(buildFixture({}, { mock: true, validate: true })).rejects.toBeInstanceOf(
      SukuBuildError,
    );
  });

  /** Even a preview build must not carry unrelated .env values. */
  it("still injects no secret from .env", async () => {
    const built = await buildFixture({}, { mock: true });
    expect(allText(built.outDir)).not.toContain(DB_SECRET);
  }, 120_000);
});
