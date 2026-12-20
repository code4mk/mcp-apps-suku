import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { loadManifest, type LoadedManifest, type SukuManifest } from "../src/manifest.js";

const temporary: string[] = [];

export function cleanupTemp(): void {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/** Write a build directory to disk, so helpers are tested against real files. */
export function writeBuild(
  manifest: SukuManifest,
  files: Record<string, string>,
): LoadedManifest {
  const dir = mkdtempSync(join(tmpdir(), "suku-server-"));
  temporary.push(dir);

  writeFileSync(join(dir, "suku-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const [path, contents] of Object.entries(files)) {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, contents);
  }
  return loadManifest(dir);
}

export function simpleManifest(overrides: Partial<SukuManifest> = {}): SukuManifest {
  return {
    version: 1,
    app: "demo",
    format: "independent",
    assetBaseUrl: null,
    entries: {
      projects: {
        dir: "apps/projects",
        file: "apps/projects/index.html",
        resourceUri: "ui://demo/projects",
        assets: [
          { path: "apps/projects/assets/index-aaa.js", type: "script" },
          { path: "apps/projects/assets/index-bbb.css", type: "style" },
        ],
      },
    },
    ...overrides,
  };
}

export const SIMPLE_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <script type="module" src="./assets/index-aaa.js"></script>
    <link rel="stylesheet" href="./assets/index-bbb.css">
  </head>
  <body><div id="root"></div></body>
</html>
`;

export const SIMPLE_FILES = {
  "apps/projects/index.html": SIMPLE_HTML,
  "apps/projects/assets/index-aaa.js": 'console.log("hello");\n',
  "apps/projects/assets/index-bbb.css": "#root { color: red; }\n",
};
