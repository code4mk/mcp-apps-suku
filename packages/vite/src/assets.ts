import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { posix } from "node:path";

export type AssetType = "script" | "style" | "asset";

export interface AssetRef {
  /** Path relative to the manifest. */
  path: string;
  type: AssetType;
  integrity?: string;
}

interface Reference {
  readonly raw: string;
  readonly url: string;
  readonly type: AssetType;
  readonly index: number;
}

const REFERENCE =
  /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi;

/**
 * Read asset references from an emitted document, in document order.
 *
 * The HTML is the truth about load order, so it is parsed rather than
 * inferred from bundle metadata: a server inlining the manifest's assets
 * in order then produces a document that behaves like the original.
 */
export function readReferences(html: string): Reference[] {
  const found: Reference[] = [];
  for (const match of html.matchAll(REFERENCE)) {
    const raw = match[0];
    const url = match[1] ?? match[2];
    if (!url) continue;

    const isScript = raw.toLowerCase().startsWith("<script");
    if (!isScript && !/\brel=["']?stylesheet/i.test(raw)) continue;

    found.push({
      raw,
      url,
      type: isScript ? "script" : "style",
      index: match.index,
    });
  }
  return found;
}

export function isExternal(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//");
}

/** The asset's path inside the entry directory, or null if not local. */
export function localPath(url: string): string | null {
  if (isExternal(url) || url.startsWith("data:")) return null;
  const clean = (url.split("?")[0] ?? url).split("#")[0] ?? url;
  return clean.replace(/^\.?\//, "");
}

export function subresourceIntegrity(bytes: Buffer): string {
  return `sha384-${createHash("sha384").update(bytes).digest("base64")}`;
}

/**
 * Collect an entry's assets, in load order, with their types.
 *
 * `assetBaseUrl` is passed so Strategy A, whose documents carry absolute
 * URLs, still reports repository-relative manifest paths.
 */
export function collectAssets(
  html: string,
  entryDir: string,
  outDir: string,
  options: { assetBaseUrl?: string | null; integrity?: boolean } = {},
): AssetRef[] {
  const base = options.assetBaseUrl ?? null;
  const assets: AssetRef[] = [];

  for (const ref of readReferences(html)) {
    let relativeUrl: string | null;

    if (base && ref.url.startsWith(base)) {
      // Strategy A rewrote this to an absolute URL; recover the path
      // the file actually occupies on disk.
      relativeUrl = ref.url.slice(base.length).replace(new RegExp(`^${entryDirName(entryDir)}/`), "");
    } else {
      relativeUrl = localPath(ref.url);
    }
    if (!relativeUrl) continue;

    const path = posix.join(entryDir, relativeUrl);
    const asset: AssetRef = { path, type: ref.type };

    if (options.integrity) {
      try {
        asset.integrity = subresourceIntegrity(readFileSync(posix.join(outDir, path)));
      } catch {
        // Reported by output validation, which names the entry.
      }
    }
    assets.push(asset);
  }

  return assets;
}

function entryDirName(entryDir: string): string {
  return entryDir.split("/").pop() ?? entryDir;
}

/**
 * Add integrity and crossorigin to remote references.
 *
 * A cross-origin module script is read, not merely executed, so it needs
 * `crossorigin` for SRI to be checkable at all.
 */
export function applyIntegrity(html: string, assets: readonly AssetRef[]): string {
  const byFile = new Map<string, string>();
  for (const asset of assets) {
    if (asset.integrity) byFile.set(posix.basename(asset.path), asset.integrity);
  }

  return html.replace(REFERENCE, (raw: string, src?: string, href?: string) => {
    const url = src ?? href;
    if (!url || !isExternal(url)) return raw;

    const integrity = byFile.get(posix.basename((url.split("?")[0] ?? url)));
    if (!integrity || /\bintegrity=/i.test(raw)) return raw;

    const attributes = ` integrity="${integrity}" crossorigin="anonymous"`;
    return raw.endsWith("/>")
      ? `${raw.slice(0, -2)}${attributes} />`
      : `${raw.slice(0, -1)}${attributes}>`;
  });
}

/**
 * Replace local references with their contents, yielding a document with
 * no external references.
 *
 * `</script>` inside bundled code would end the block early, so it is
 * escaped. The same hazard exists for `<!--`, which opens an HTML comment
 * inside a script element.
 */
export function inlineAssets(html: string, entryDir: string, outDir: string): string {
  const references = readReferences(html);
  let result = "";
  let cursor = 0;

  for (const ref of references) {
    const relativeUrl = localPath(ref.url);
    if (!relativeUrl) continue;

    let contents: string;
    try {
      contents = readFileSync(posix.join(outDir, entryDir, relativeUrl), "utf8");
    } catch {
      continue;
    }

    result += html.slice(cursor, ref.index);
    result +=
      ref.type === "script"
        ? `<script type="module">${escapeScript(contents)}</script>`
        : `<style>${contents}</style>`;
    cursor = ref.index + ref.raw.length;

    // A <script src> element has a closing tag that must go too.
    if (ref.type === "script") {
      const closing = /^\s*<\/script>/i.exec(html.slice(cursor));
      if (closing) cursor += closing[0].length;
    }
  }

  return result + html.slice(cursor);
}

export function escapeScript(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}
