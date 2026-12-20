import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { SukuServerError, loadManifest, readAsset, resolveAssetPath } from "../src/manifest.js";
import { entryIds, resourceMeta, resourceUriFor, toolMeta } from "../src/resource.js";
import { SIMPLE_FILES, cleanupTemp, simpleManifest, writeBuild } from "./helpers.js";

afterAll(cleanupTemp);

describe("loadManifest", () => {
  it("reads a build directory", () => {
    const loaded = writeBuild(simpleManifest(), SIMPLE_FILES);
    expect(loaded.manifest.app).toBe("demo");
    expect(entryIds(loaded)).toEqual(["projects"]);
  });

  it("explains how to fix a missing manifest", () => {
    const dir = mkdtempSync(join(tmpdir(), "suku-empty-"));
    expect(() => loadManifest(dir)).toThrow(/No suku-manifest\.json/);
    expect(() => loadManifest(dir)).toThrow(/suku build/);
  });

  it("reports invalid JSON rather than crashing obscurely", () => {
    const dir = mkdtempSync(join(tmpdir(), "suku-bad-"));
    writeFileSync(join(dir, "suku-manifest.json"), "{ not json");
    expect(() => loadManifest(dir)).toThrow(/not valid JSON/);
  });

  /** Failing at boot beats failing on the first tool call. */
  it("rejects an unsupported schema version", () => {
    expect(() => writeBuild(simpleManifest({ version: 2 }), SIMPLE_FILES)).toThrow(
      /version 2 is not supported/,
    );
  });

  it("warns loudly about a mock build", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    writeBuild(simpleManifest({ mock: true }), SIMPLE_FILES);

    expect(warn).toHaveBeenCalled();
    expect(warn.mock.calls[0]?.[0]).toMatch(/not a production artifact/);
    warn.mockRestore();
  });
});

describe("path resolution", () => {
  const loaded = (): ReturnType<typeof writeBuild> =>
    writeBuild(simpleManifest(), SIMPLE_FILES);

  it("resolves a relative path inside the build", () => {
    expect(resolveAssetPath(loaded(), "apps/projects/index.html")).toContain(
      "apps/projects/index.html",
    );
  });

  /**
   * The manifest is a build artifact, not user input — but it is still a
   * file that turns into file reads, so a path that climbs out fails here.
   */
  it("refuses a path that escapes the build directory", () => {
    expect(() => resolveAssetPath(loaded(), "../../etc/passwd")).toThrow(/escapes/);
    expect(() => resolveAssetPath(loaded(), "apps/../../secret")).toThrow(/escapes/);
  });

  it("refuses an absolute path", () => {
    expect(() => resolveAssetPath(loaded(), "/etc/passwd")).toThrow(/must be relative/);
  });

  it("names the file when it is missing", () => {
    expect(() => readAsset(loaded(), "apps/projects/assets/gone.js")).toThrow(
      /gone\.js.*missing/s,
    );
  });
});

describe("resource metadata", () => {
  const strategyB = (): ReturnType<typeof writeBuild> =>
    writeBuild(simpleManifest(), SIMPLE_FILES);
  const strategyA = (): ReturnType<typeof writeBuild> =>
    writeBuild(
      simpleManifest({ assetBaseUrl: "https://cdn.example.com/demo/" }),
      SIMPLE_FILES,
    );

  /** Nothing is loaded from the network, so nothing needs permitting. */
  it("declares no domains under Strategy B", () => {
    expect(resourceMeta(strategyB())).toEqual({});
  });

  /**
   * Sandbox permissions, for a UI that captures rather than plays.
   *
   * The SDK spells a requested permission as an empty object keyed by
   * name, which is easy to get subtly wrong by hand.
   */
  it("requests sandbox permissions in the SDK's shape", () => {
    expect(resourceMeta(strategyB(), { permissions: ["microphone", "camera"] })).toEqual({
      permissions: { camera: {}, microphone: {} },
    });
  });

  it("asks for nothing when no permission is requested", () => {
    expect(resourceMeta(strategyB(), { permissions: [] }).permissions).toBeUndefined();
  });

  it("de-duplicates repeated permissions", () => {
    expect(
      resourceMeta(strategyB(), { permissions: ["camera", "camera"] }).permissions,
    ).toEqual({ camera: {} });
  });

  /**
   * A host ignores a permission it does not recognise, so a typo would
   * otherwise cost nothing at build time and everything at runtime.
   */
  it("rejects a permission the spec does not define", () => {
    expect(() =>
      resourceMeta(strategyB(), {
        permissions: ["mic" as never],
      }),
    ).toThrow(/Unknown permission "mic"/);
  });

  /**
   * Without this the iframe refuses the origin and the UI fails with
   * nothing on the page to explain it.
   */
  it("puts the asset origin in the resource CSP under Strategy A", () => {
    expect(resourceMeta(strategyA())).toEqual({
      csp: { resourceDomains: ["https://cdn.example.com"] },
    });
  });

  it("uses the origin, not the full base URL", () => {
    const meta = resourceMeta(strategyA());
    expect(meta.csp?.resourceDomains?.[0]).toBe("https://cdn.example.com");
  });

  it("merges extra domains and sorts them deterministically", () => {
    const meta = resourceMeta(strategyA(), {
      resourceDomains: ["https://fonts.example.com"],
      connectDomains: ["https://api.example.com", "wss://live.example.com"],
    });

    expect(meta.csp?.resourceDomains).toEqual([
      "https://cdn.example.com",
      "https://fonts.example.com",
    ]);
    expect(meta.csp?.connectDomains).toEqual([
      "https://api.example.com",
      "wss://live.example.com",
    ]);
  });

  it("does not duplicate an origin given twice", () => {
    const meta = resourceMeta(strategyA(), {
      resourceDomains: ["https://cdn.example.com"],
    });
    expect(meta.csp?.resourceDomains).toEqual(["https://cdn.example.com"]);
  });

  it("passes through the border preference", () => {
    expect(resourceMeta(strategyB(), { prefersBorder: true }).prefersBorder).toBe(true);
  });
});

describe("tool wiring", () => {
  const loaded = (): ReturnType<typeof writeBuild> =>
    writeBuild(simpleManifest(), SIMPLE_FILES);

  it("builds _meta.ui.resourceUri for a tool", () => {
    expect(toolMeta(loaded(), "projects")).toEqual({
      ui: { resourceUri: "ui://demo/projects" },
    });
  });

  it("does not emit the deprecated flat spelling", () => {
    expect(JSON.stringify(toolMeta(loaded(), "projects"))).not.toContain("ui/resourceUri");
  });

  it("reports an entry's resource URI", () => {
    expect(resourceUriFor(loaded(), "projects")).toBe("ui://demo/projects");
  });

  it("fails on an unknown entry rather than inventing a URI", () => {
    expect(() => resourceUriFor(loaded(), "ghost")).toThrow(SukuServerError);
  });
});
