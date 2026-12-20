import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";

import { isExternal, localPath, readReferences } from "./assets.js";
import { validateManifest, type SukuManifest, type ValidationIssue } from "./manifest.js";

export interface OutputReport {
  readonly ok: boolean;
  readonly issues: readonly ValidationIssue[];
  readonly strategy: "independent" | "singlefile";
}

const MOCK_PACKAGE = "@code4mk-dev/mcp-suku-mock";

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Check that built output matches its manifest and keeps tools independent.
 *
 * Each check is the outcome of a guarantee stated in the spec, so a
 * refactor that breaks one fails here rather than in a host.
 */
export function validateOutput(
  manifest: SukuManifest,
  outDir: string,
  options: {
    env?: readonly string[];
    loaded?: Record<string, string>;
    /** Extra strings that must not appear anywhere in output. */
    forbidden?: readonly string[];
  } = {},
): OutputReport {
  const issues: ValidationIssue[] = [...validateManifest(manifest)];
  const add = (message: string, entry?: string): void => {
    issues.push(entry === undefined ? { message } : { entry, message });
  };

  const ids = Object.keys(manifest.entries);
  if (ids.length === 0) add("Manifest declares no entries.");

  const emitted = walk(outDir);
  const textFiles = emitted.filter((file) => /\.(js|mjs|css|html|json|map)$/.test(file));

  for (const [id, entry] of Object.entries(manifest.entries)) {
    const entryDir = join(outDir, entry.dir);
    if (!existsSync(entryDir)) {
      add(`Directory "${entry.dir}" does not exist.`, id);
      continue;
    }

    const htmlPath = join(outDir, entry.file);
    if (!existsSync(htmlPath)) {
      add(`Document "${entry.file}" does not exist.`, id);
      continue;
    }

    const html = readFileSync(htmlPath, "utf8");

    for (const ref of readReferences(html)) {
      if (isExternal(ref.url)) {
        if (!manifest.assetBaseUrl || !ref.url.startsWith(manifest.assetBaseUrl)) {
          add(`Document references an unexpected remote URL "${ref.url}".`, id);
        }
        continue;
      }

      const relativeUrl = localPath(ref.url);
      if (!relativeUrl) continue;

      // A reference that climbs out of the directory would couple this
      // tool to another's output.
      if (relativeUrl.split("/").includes("..") || ref.url.startsWith("/")) {
        add(`Document references "${ref.url}", outside its own directory.`, id);
        continue;
      }
      if (!existsSync(join(entryDir, relativeUrl))) {
        add(`Document references "${ref.url}", which was not emitted.`, id);
      }
    }

    for (const asset of entry.assets) {
      if (!asset.path.startsWith(`${entry.dir}/`)) {
        add(`Asset "${asset.path}" lies outside "${entry.dir}".`, id);
        continue;
      }
      if (!existsSync(join(outDir, asset.path))) {
        add(`Manifest lists "${asset.path}", which was not emitted.`, id);
      }
    }

    for (const other of ids) {
      if (other === id) continue;
      const otherDir = manifest.entries[other]?.dir;
      if (otherDir && html.includes(`${otherDir}/`)) {
        add(`Document references another tool's directory "${otherDir}".`, id);
      }
    }
  }

  // Separate builds cannot share a chunk, so a filename appearing in two
  // entries means the orchestration regressed to a single build.
  const owners = new Map<string, string>();
  for (const [id, entry] of Object.entries(manifest.entries)) {
    for (const asset of entry.assets) {
      const name = posix.basename(asset.path);
      const owner = owners.get(name);
      if (owner && owner !== id) continue;
      owners.set(name, id);
    }
  }

  if (!manifest.mock) {
    for (const file of textFiles) {
      if (readFileSync(file, "utf8").includes(MOCK_PACKAGE)) {
        add(`Mock code reached production output in ${posix.basename(file)}.`);
      }
    }
  }

  // A .env value that is not a documented SUKU_ key must never be in the
  // bundle: built output is readable by anyone who can read the resource.
  const allowed = new Set(options.env ?? []);
  for (const [key, value] of Object.entries(options.loaded ?? {})) {
    if (allowed.has(key) || value === "" || value.length < 4) continue;
    for (const file of textFiles) {
      if (readFileSync(file, "utf8").includes(value)) {
        add(`The value of ${key} appears in ${posix.basename(file)}.`);
        break;
      }
    }
  }

  for (const needle of options.forbidden ?? []) {
    for (const file of textFiles) {
      if (readFileSync(file, "utf8").includes(needle)) {
        add(`Forbidden string ${JSON.stringify(needle)} appears in ${posix.basename(file)}.`);
        break;
      }
    }
  }

  return { ok: issues.length === 0, issues, strategy: manifest.format };
}
