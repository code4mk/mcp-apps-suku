import type { AssetRef, AssetType } from "./assets.js";

/** Incremented only on a real breaking change after release. */
export const MANIFEST_VERSION = 1;

export interface ManifestEntry {
  readonly dir: string;
  readonly file: string;
  readonly resourceUri: string;
  readonly assets: readonly AssetRef[];
}

export interface SukuManifest {
  readonly version: number;
  readonly app: string;
  readonly format: "independent" | "singlefile";
  readonly assetBaseUrl: string | null;
  readonly entries: Readonly<Record<string, ManifestEntry>>;
  /** Present and true only for a fixture-driven preview build. */
  readonly mock?: true;
}

const ASSET_TYPES = new Set<AssetType>(["script", "style", "asset"]);

export interface ValidationIssue {
  readonly entry?: string;
  readonly message: string;
}

/**
 * Validate a manifest's shape.
 *
 * Servers consume this file, so a malformed one is a deployment failure
 * rather than a local inconvenience.
 */
export function validateManifest(value: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (message: string, entry?: string): void => {
    issues.push(entry === undefined ? { message } : { entry, message });
  };

  if (typeof value !== "object" || value === null) {
    return [{ message: "Manifest must be an object." }];
  }
  const manifest = value as Record<string, unknown>;

  if (manifest["version"] !== MANIFEST_VERSION) {
    add(`Expected version ${MANIFEST_VERSION}, found ${String(manifest["version"])}.`);
  }
  if (typeof manifest["app"] !== "string" || manifest["app"] === "") {
    add("`app` must be a non-empty string.");
  }
  if (manifest["format"] !== "independent" && manifest["format"] !== "singlefile") {
    add(`Invalid format ${JSON.stringify(manifest["format"])}.`);
  }
  if (manifest["assetBaseUrl"] !== null && typeof manifest["assetBaseUrl"] !== "string") {
    add("`assetBaseUrl` must be a string or null.");
  }
  if ("mock" in manifest && manifest["mock"] !== true) {
    add("`mock`, when present, must be true.");
  }

  const entries = manifest["entries"];
  if (typeof entries !== "object" || entries === null) {
    add("`entries` must be an object.");
    return issues;
  }

  const seenUri = new Map<string, string>();

  for (const [id, raw] of Object.entries(entries as Record<string, unknown>)) {
    if (typeof raw !== "object" || raw === null) {
      add("Entry must be an object.", id);
      continue;
    }
    const entry = raw as Record<string, unknown>;

    for (const key of ["dir", "file", "resourceUri"]) {
      if (typeof entry[key] !== "string" || entry[key] === "") {
        add(`\`${key}\` must be a non-empty string.`, id);
      }
    }

    for (const key of ["dir", "file"]) {
      const path = entry[key];
      if (typeof path === "string" && (path.startsWith("/") || /^[a-z]:/i.test(path))) {
        add(`\`${key}\` must be relative to the manifest, not "${path}".`, id);
      }
      if (typeof path === "string" && path.split("/").includes("..")) {
        add(`\`${key}\` must not escape the output directory.`, id);
      }
    }

    const uri = entry["resourceUri"];
    if (typeof uri === "string") {
      const clash = seenUri.get(uri);
      if (clash) add(`Resource URI ${uri} is also used by "${clash}".`, id);
      else seenUri.set(uri, id);
    }

    const assets = entry["assets"];
    if (!Array.isArray(assets)) {
      add("`assets` must be an array.", id);
      continue;
    }

    for (const [index, asset] of assets.entries()) {
      if (typeof asset !== "object" || asset === null) {
        add(`Asset ${index} must be an object.`, id);
        continue;
      }
      const record = asset as Record<string, unknown>;
      if (typeof record["path"] !== "string" || record["path"] === "") {
        add(`Asset ${index} needs a path.`, id);
      }
      if (!ASSET_TYPES.has(record["type"] as AssetType)) {
        add(`Asset ${index} has an unknown type ${JSON.stringify(record["type"])}.`, id);
      }
      const dir = entry["dir"];
      const path = record["path"];
      if (typeof dir === "string" && typeof path === "string" && !path.startsWith(`${dir}/`)) {
        // A tool's directory must be self-contained; an asset outside it
        // would couple two tools the protocol treats as unrelated.
        add(`Asset "${path}" lies outside the entry directory "${dir}".`, id);
      }
      if (record["integrity"] !== undefined && typeof record["integrity"] !== "string") {
        add(`Asset ${index} has a non-string integrity value.`, id);
      }
    }
  }

  return issues;
}

/** Stable key order, so identical builds produce identical bytes. */
export function serializeManifest(manifest: SukuManifest): string {
  const entries: Record<string, ManifestEntry> = {};
  for (const id of Object.keys(manifest.entries).sort()) {
    const entry = manifest.entries[id];
    if (entry) entries[id] = entry;
  }

  const ordered: Record<string, unknown> = {
    version: manifest.version,
    app: manifest.app,
    format: manifest.format,
    assetBaseUrl: manifest.assetBaseUrl,
  };
  if (manifest.mock) ordered["mock"] = true;
  ordered["entries"] = entries;

  return `${JSON.stringify(ordered, null, 2)}\n`;
}
