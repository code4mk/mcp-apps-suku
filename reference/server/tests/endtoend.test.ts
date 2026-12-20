import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildSuku } from "@code4mk-dev/mcp-suku-vite";

import { documentFor, inlineEntry } from "../src/inline.js";
import { loadManifest, type LoadedManifest } from "../src/manifest.js";
import { resourceMeta, toolMeta } from "../src/resource.js";
import { cleanupTemp } from "./helpers.js";

const here = fileURLToPath(new URL(".", import.meta.url));
// The build fixture already exists; reuse it rather than inventing a second.
const PROJECT = resolve(here, "../../../packages/vite/tests/fixture");

let loaded: LoadedManifest;
let outDir: string;

/**
 * The seam between the two halves of the framework: output the build
 * actually produced, read by the server package. Hand-written fixtures
 * cannot catch a disagreement between them.
 */
beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "suku-e2e-"));
  await buildSuku({
    root: PROJECT,
    logger: () => undefined,
    config: { name: "e2e-app", build: { outDir } },
  });
  loaded = loadManifest(outDir);
}, 120_000);

afterAll(cleanupTemp);

describe("a real build, served", () => {
  it("reads the manifest the build wrote", () => {
    expect(loaded.manifest.version).toBe(1);
    expect(loaded.manifest.app).toBe("e2e-app");
    expect(Object.keys(loaded.manifest.entries).sort()).toEqual([
      "analytics",
      "projects",
      "tickets",
    ]);
  });

  it("builds a self-contained document for every entry", () => {
    for (const id of Object.keys(loaded.manifest.entries)) {
      const html = inlineEntry(loaded, id);

      expect(html, id).not.toMatch(/<script[^>]*\ssrc=/i);
      expect(html, id).not.toMatch(/rel=["']?stylesheet/i);
      expect(html, id).not.toContain("assets/");
      expect(html, id).toContain('<div id="root">');
    }
  });

  it("carries the application's real code into the document", () => {
    const html = inlineEntry(loaded, "projects");
    // The shared component compiled into this tool's bundle.
    expect(html).toContain("shared-card-component");
    expect(html).toContain("data-entry");
  });

  it("inlines the stylesheet the build emitted", () => {
    expect(inlineEntry(loaded, "projects")).toMatch(/<style>[^<]*\.card/);
  });

  /** Minified bundles are exactly where such a literal hides. */
  it("produces a document with one script element and one style element", () => {
    const html = inlineEntry(loaded, "projects");
    expect([...html.matchAll(/<script/gi)]).toHaveLength(1);
    expect([...html.matchAll(/<\/script>/gi)]).toHaveLength(1);
    expect([...html.matchAll(/<style>/gi)]).toHaveLength(1);
  });

  it("is deterministic across reads", () => {
    expect(inlineEntry(loaded, "projects")).toBe(inlineEntry(loaded, "projects"));
  });

  it("wires every tool to its own resource URI", () => {
    const uris = Object.keys(loaded.manifest.entries).map(
      (id) => toolMeta(loaded, id).ui.resourceUri,
    );
    expect(new Set(uris).size).toBe(uris.length);
    expect(uris).toContain("ui://e2e-app/projects");
  });

  it("needs no CSP domains, because nothing is loaded from the network", () => {
    expect(resourceMeta(loaded)).toEqual({});
  });

  it("carries no mock code or fixture data into the served document", () => {
    for (const id of Object.keys(loaded.manifest.entries)) {
      const html = documentFor(loaded, id);
      expect(html, id).not.toContain("@code4mk-dev/mcp-suku-mock");
      expect(html, id).not.toContain("fixture-only-marker-do-not-ship");
    }
  });
});

describe("a real Strategy A build, served", () => {
  let remote: LoadedManifest;

  beforeAll(async () => {
    const dir = mkdtempSync(join(tmpdir(), "suku-e2e-a-"));
    await buildSuku({
      root: PROJECT,
      logger: () => undefined,
      config: {
        name: "e2e-app",
        build: { outDir: dir, assetBaseUrl: "https://cdn.example.com/e2e/" },
      },
    });
    remote = loadManifest(dir);
  }, 120_000);

  it("emits the asset origin into the resource CSP", () => {
    expect(resourceMeta(remote)).toEqual({
      csp: { resourceDomains: ["https://cdn.example.com"] },
    });
  });

  it("serves the document with its absolute URLs intact", () => {
    const html = documentFor(remote, "projects");
    expect(html).toContain("https://cdn.example.com/e2e/projects/assets/");
    expect(html).toContain("integrity=");
  });

  it("refuses to inline what is meant to be served", () => {
    expect(() => inlineEntry(remote, "projects")).toThrow(/must not be inlined/);
  });
});

describe("a real singlefile build, served", () => {
  it("needs no inlining, because the build already did it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "suku-e2e-s-"));
    await buildSuku({
      root: PROJECT,
      logger: () => undefined,
      config: { name: "e2e-app", build: { outDir: dir, format: "singlefile" } },
    });
    const single = loadManifest(dir);

    const html = documentFor(single, "projects");
    expect(html).not.toContain("assets/");
    expect(html).toContain("<script type=\"module\">");
    // The document on disk is already what the server serves.
    expect(html).toBe(
      readFileSync(join(dir, single.manifest.entries["projects"]!.file), "utf8"),
    );
  }, 120_000);
});
