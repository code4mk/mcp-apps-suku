import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  applyIntegrity,
  escapeScript,
  isExternal,
  localPath,
  readReferences,
  subresourceIntegrity,
  unreachableAssets,
} from "../src/assets.js";
import { MANIFEST_VERSION, serializeManifest, validateManifest } from "../src/manifest.js";
import type { SukuManifest } from "../src/manifest.js";
import { runtimeModule } from "../src/virtual.js";
import { INJECTED_ENV_KEYS } from "../src/plugin.js";

describe("reading asset references", () => {
  const html = `<!DOCTYPE html><html><head>
    <link rel="stylesheet" href="./assets/a.css">
    <link rel="icon" href="./favicon.ico">
    <script type="module" src="./assets/b.js"></script>
  </head><body></body></html>`;

  it("reads scripts and stylesheets in document order", () => {
    expect(readReferences(html).map((r) => [r.type, r.url])).toEqual([
      ["style", "./assets/a.css"],
      ["script", "./assets/b.js"],
    ]);
  });

  it("ignores a link that is not a stylesheet", () => {
    expect(readReferences(html).some((r) => r.url.includes("favicon"))).toBe(false);
  });

  it("recognises remote and local references", () => {
    expect(isExternal("https://cdn.example.com/a.js")).toBe(true);
    expect(isExternal("//cdn.example.com/a.js")).toBe(true);
    expect(isExternal("./assets/a.js")).toBe(false);

    expect(localPath("./assets/a.js?v=1")).toBe("assets/a.js");
    expect(localPath("https://x/a.js")).toBeNull();
    expect(localPath("data:text/css,body{}")).toBeNull();
  });
});

describe("subresource integrity", () => {
  it("produces a stable sha384 hash", () => {
    const hash = subresourceIntegrity(Buffer.from("console.log(1)\n"));
    expect(hash).toMatch(/^sha384-[A-Za-z0-9+/]+=*$/);
    expect(subresourceIntegrity(Buffer.from("console.log(1)\n"))).toBe(hash);
  });

  it("changes when the bytes change", () => {
    expect(subresourceIntegrity(Buffer.from("a"))).not.toBe(
      subresourceIntegrity(Buffer.from("b")),
    );
  });

  it("adds integrity and crossorigin to remote references only", () => {
    const html =
      `<script type="module" src="https://cdn.example.com/app/x/assets/b.js"></script>` +
      `<script type="module" src="./assets/local.js"></script>`;
    const result = applyIntegrity(html, [
      { path: "apps/x/assets/b.js", type: "script", integrity: "sha384-abc" },
      { path: "apps/x/assets/local.js", type: "script", integrity: "sha384-def" },
    ]);

    expect(result).toContain('integrity="sha384-abc"');
    expect(result).toContain('crossorigin="anonymous"');
    expect(result).not.toContain("sha384-def");
  });

  it("does not double-apply", () => {
    const html = `<script src="https://cdn.x/a/assets/b.js" integrity="sha384-old"></script>`;
    const result = applyIntegrity(html, [
      { path: "apps/a/assets/b.js", type: "script", integrity: "sha384-new" },
    ]);
    expect(result).toContain("sha384-old");
    expect(result).not.toContain("sha384-new");
  });
});

/** A `</script>` inside bundled code would end the block early. */
describe("script escaping", () => {
  it("neutralises a closing tag in string data", () => {
    expect(escapeScript('const s = "</script>";')).toBe('const s = "<\\/script>";');
    expect(escapeScript("const s = '</SCRIPT >';")).toContain("<\\/script");
  });

  it("neutralises a comment opener", () => {
    expect(escapeScript("const s = '<!--';")).toBe("const s = '<\\!--';");
  });

  it("leaves ordinary code alone", () => {
    const code = "export const x = 1 < 2;";
    expect(escapeScript(code)).toBe(code);
  });
});

describe("manifest schema", () => {
  const valid: SukuManifest = {
    version: MANIFEST_VERSION,
    app: "demo",
    format: "independent",
    assetBaseUrl: null,
    entries: {
      a: {
        dir: "apps/a",
        file: "apps/a/index.html",
        resourceUri: "ui://demo/a",
        assets: [{ path: "apps/a/assets/x.js", type: "script" }],
      },
    },
  };

  it("accepts a well-formed manifest", () => {
    expect(validateManifest(valid)).toEqual([]);
  });

  it("rejects a wrong version", () => {
    expect(validateManifest({ ...valid, version: 2 })).toHaveLength(1);
  });

  it("rejects an absolute path", () => {
    const broken = structuredClone(valid) as unknown as {
      entries: Record<string, { file: string }>;
    };
    const entry = broken.entries["a"];
    if (entry) entry.file = "/Users/someone/dist/apps/a/index.html";
    expect(validateManifest(broken).some((i) => /relative/.test(i.message))).toBe(true);
  });

  it("rejects a path escaping the output directory", () => {
    const broken = structuredClone(valid) as unknown as {
      entries: Record<string, { dir: string }>;
    };
    const entry = broken.entries["a"];
    if (entry) entry.dir = "apps/../../etc";
    expect(validateManifest(broken).some((i) => /escape/.test(i.message))).toBe(true);
  });

  it("rejects duplicate resource URIs", () => {
    const broken = {
      ...valid,
      entries: { ...valid.entries, b: { ...valid.entries["a"]!, dir: "apps/b" } },
    };
    expect(validateManifest(broken).some((i) => /also used/.test(i.message))).toBe(true);
  });

  it("rejects an unknown asset type", () => {
    const broken = structuredClone(valid) as unknown as {
      entries: Record<string, { assets: { type: string }[] }>;
    };
    const asset = broken.entries["a"]?.assets[0];
    if (asset) asset.type = "font";
    expect(validateManifest(broken).some((i) => /unknown type/.test(i.message))).toBe(true);
  });

  it("rejects an asset outside its entry directory", () => {
    const broken = structuredClone(valid) as unknown as {
      entries: Record<string, { assets: { path: string }[] }>;
    };
    const asset = broken.entries["a"]?.assets[0];
    if (asset) asset.path = "apps/b/assets/x.js";
    expect(validateManifest(broken).some((i) => /outside/.test(i.message))).toBe(true);
  });

  it("serialises deterministically with sorted entries", () => {
    const unsorted: SukuManifest = {
      ...valid,
      entries: {
        z: { ...valid.entries["a"]!, dir: "apps/z", resourceUri: "ui://demo/z" },
        a: valid.entries["a"]!,
      },
    };
    const text = serializeManifest(unsorted);
    expect(text.indexOf('"a"')).toBeLessThan(text.indexOf('"z"'));
    expect(serializeManifest(unsorted)).toBe(text);
    expect(text.endsWith("\n")).toBe(true);
  });

  it("includes the mock flag only when set", () => {
    expect(serializeManifest(valid)).not.toContain('"mock"');
    expect(serializeManifest({ ...valid, mock: true })).toContain('"mock": true');
  });
});

describe("virtual runtime module", () => {
  /** The production branch must not mention the mock package at all. */
  it("emits only the bridge when mocking is off", () => {
    const code = runtimeModule({ mock: false, fixtures: [] });
    expect(code).toContain("createBridgeRuntime");
    expect(code).not.toContain("mcp-suku-mock");
    expect(code).toContain("export const isMock = false");
  });

  it("emits the mock runtime and its fixtures when on", () => {
    const code = runtimeModule({ mock: true, fixtures: ["/p/mocks.ts"], scenario: "empty" });
    expect(code).toContain("createMockRuntime");
    expect(code).toContain('"/p/mocks.ts"');
    expect(code).toContain('"empty"');
  });

  it("merges several fixture modules, scoped last", () => {
    const code = runtimeModule({
      mock: true,
      fixtures: ["/p/shared.ts", "/p/scoped.ts"],
    });
    expect(code).toContain("fixtures0");
    expect(code).toContain("fixtures1");
    expect(code.indexOf("...fixtures0.tools")).toBeLessThan(
      code.indexOf("...fixtures1.tools"),
    );
  });

  it("lets a query parameter pick the scenario", () => {
    expect(runtimeModule({ mock: true, fixtures: [] })).toContain('params.get("scenario")');
  });
});

describe("injected environment keys", () => {
  /** A .env routinely holds credentials; only these may reach a bundle. */
  it("is a closed list of SUKU_ keys", () => {
    expect([...INJECTED_ENV_KEYS]).toEqual([
      "SUKU_MOCK",
      "SUKU_SCENARIO",
      "SUKU_MOCK_LATENCY",
      "SUKU_MOCK_ERROR_RATE",
      "SUKU_MOCK_STRICT",
      "SUKU_MOCK_INSPECTOR",
    ]);
    for (const key of INJECTED_ENV_KEYS) expect(key.startsWith("SUKU_")).toBe(true);
  });
});

/**
 * The silent-font case.
 *
 * Vite emits any asset over `assetsInlineLimit` as its own file. With
 * no `assetBaseUrl` the document is handed to the host as a string, so
 * a `url(...)` in the CSS pointing at that file resolves against
 * nothing: the stylesheet still loads, the rule still applies, and the
 * font simply never arrives. Nothing logs. This is what catches it.
 */
describe("unreachable assets", () => {
  function build(files: readonly string[]): string {
    const out = mkdtempSync(join(tmpdir(), "suku-unreachable-"));
    mkdirSync(join(out, "apps", "greeting", "assets"), { recursive: true });
    for (const file of files) writeFileSync(join(out, file), "x");
    return out;
  }

  const assets = [
    { path: "apps/greeting/assets/index.js", type: "script" as const },
    { path: "apps/greeting/assets/index.css", type: "style" as const },
  ];

  it("finds a font the HTML never references", () => {
    const out = build([
      "apps/greeting/index.html",
      "apps/greeting/assets/index.js",
      "apps/greeting/assets/index.css",
      "apps/greeting/assets/body-ab12.woff2",
    ]);

    expect(unreachableAssets("apps/greeting", out, assets)).toEqual([
      "apps/greeting/assets/body-ab12.woff2",
    ]);
  });

  it("says nothing when every file travels with the document", () => {
    const out = build([
      "apps/greeting/index.html",
      "apps/greeting/assets/index.js",
      "apps/greeting/assets/index.css",
    ]);

    expect(unreachableAssets("apps/greeting", out, assets)).toEqual([]);
  });

  it("looks inside nested directories", () => {
    const out = build(["apps/greeting/index.html"]);
    mkdirSync(join(out, "apps", "greeting", "media", "deep"), { recursive: true });
    writeFileSync(join(out, "apps", "greeting", "media", "deep", "clip.mp4"), "x");

    expect(unreachableAssets("apps/greeting", out, [])).toEqual([
      "apps/greeting/media/deep/clip.mp4",
    ]);
  });
});
