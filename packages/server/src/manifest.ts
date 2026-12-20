import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, normalize, resolve, sep } from "node:path";

/** Mirrors the build artifact. Kept here so a server need not depend on the build. */
export interface SukuAsset {
  readonly path: string;
  readonly type: "script" | "style" | "asset";
  readonly integrity?: string;
}

export interface SukuManifestEntry {
  readonly dir: string;
  readonly file: string;
  readonly resourceUri: string;
  readonly assets: readonly SukuAsset[];
}

export interface SukuManifest {
  readonly version: number;
  readonly app: string;
  readonly format: "independent" | "singlefile";
  readonly assetBaseUrl: string | null;
  readonly entries: Readonly<Record<string, SukuManifestEntry>>;
  readonly mock?: true;
}

export const SUPPORTED_MANIFEST_VERSION = 1;

export class SukuServerError extends Error {
  override readonly name = "SukuServerError";
}

export interface LoadedManifest {
  readonly manifest: SukuManifest;
  /** Directory the manifest sits in; every path resolves against it. */
  readonly dir: string;
}

/**
 * Read `suku-manifest.json` from a build directory.
 *
 * The version is checked on read, not on use: a server that starts
 * against output it cannot serve should fail at boot, not on the first
 * tool call in front of a user.
 */
export function loadManifest(outDir: string): LoadedManifest {
  const dir = resolve(outDir);
  const path = join(dir, "suku-manifest.json");

  if (!existsSync(path)) {
    throw new SukuServerError(
      `No suku-manifest.json in ${dir}. Run \`suku build\` first, or point at the build output.`,
    );
  }

  let manifest: SukuManifest;
  try {
    manifest = JSON.parse(readFileSync(path, "utf8")) as SukuManifest;
  } catch (cause) {
    throw new SukuServerError(`${path} is not valid JSON.`, { cause });
  }

  if (manifest.version !== SUPPORTED_MANIFEST_VERSION) {
    throw new SukuServerError(
      `Manifest version ${String(manifest.version)} is not supported; this package ` +
        `reads version ${SUPPORTED_MANIFEST_VERSION}. Update @code4mk-dev/mcp-suku-server.`,
    );
  }

  if (manifest.mock) {
    // Loud, because the alternative is shipping fixtures to real users.
    console.warn(
      `[suku] ${path} is flagged "mock": true. This build runs on fixtures and is ` +
        `not a production artifact.`,
    );
  }

  return { manifest, dir };
}

export function getEntry(loaded: LoadedManifest, entryId: string): SukuManifestEntry {
  const entry = loaded.manifest.entries[entryId];
  if (!entry) {
    const known = Object.keys(loaded.manifest.entries).join(", ") || "none";
    throw new SukuServerError(`No entry "${entryId}" in the manifest. Known entries: ${known}.`);
  }
  return entry;
}

/**
 * Resolve a manifest-relative path, refusing anything that escapes.
 *
 * The manifest is a build artifact rather than user input, but it is a
 * file on disk that a server reads and turns into file reads: a path
 * that climbs out of the build directory should fail here rather than
 * read whatever it points at.
 */
export function resolveAssetPath(loaded: LoadedManifest, relativePath: string): string {
  if (isAbsolute(relativePath)) {
    throw new SukuServerError(`Manifest path "${relativePath}" must be relative.`);
  }

  const full = resolve(loaded.dir, relativePath);
  if (full !== loaded.dir && !full.startsWith(loaded.dir + sep)) {
    throw new SukuServerError(
      `Manifest path "${normalize(relativePath)}" escapes the build directory.`,
    );
  }
  return full;
}

export function readAsset(loaded: LoadedManifest, relativePath: string): string {
  const path = resolveAssetPath(loaded, relativePath);
  if (!existsSync(path)) {
    // Partial output is worse than no output: a document missing its
    // script renders blank with nothing in the console to explain it.
    throw new SukuServerError(
      `Asset "${relativePath}" is listed in the manifest but missing from the build. ` +
        `The build directory is incomplete; rebuild rather than serving a partial document.`,
    );
  }
  return readFileSync(path, "utf8");
}
