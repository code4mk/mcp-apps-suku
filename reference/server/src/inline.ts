import {
  getEntry,
  readAsset,
  SukuServerError,
  type LoadedManifest,
  type SukuAsset,
} from "./manifest.js";

/**
 * Neutralise sequences that would end the element the content sits in.
 *
 * A bundled string literal containing `</script>` truncates the inlined
 * script and leaves a blank page with nothing in the console. `<!--`
 * opens a comment inside a script element and swallows the rest. Both
 * are escaped in a way that is inert to JavaScript: `<\/script>` and
 * `<\!--` parse as the original strings.
 */
export function escapeForScript(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}

/** `</style>` ends a style element the same way. CSS has no escape, so encode it. */
export function escapeForStyle(css: string): string {
  return css.replace(/<\/style/gi, "\\3c /style");
}

const SCRIPT_REFERENCE =
  /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi;

export interface InlineOptions {
  /** Drop `<link rel="modulepreload">`, which points at a file that is gone. */
  readonly stripPreloads?: boolean;
}

/**
 * Build one self-contained document for an entry.
 *
 * Asset order comes from the manifest, not from re-parsing the HTML:
 * the manifest records load order precisely so a server need not
 * reimplement HTML parsing to get it right.
 *
 * Nothing in the application's own code is rewritten. The only change is
 * that each reference becomes the file's contents.
 */
export function inlineEntry(
  loaded: LoadedManifest,
  entryId: string,
  options: InlineOptions = {},
): string {
  const entry = getEntry(loaded, entryId);
  const html = readAsset(loaded, entry.file);

  if (loaded.manifest.assetBaseUrl) {
    throw new SukuServerError(
      `Entry "${entryId}" was built for Strategy A (assetBaseUrl ` +
        `${loaded.manifest.assetBaseUrl}); its assets are served over HTTP and must ` +
        `not be inlined. Use resourceHtml() instead, or rebuild without assetBaseUrl.`,
    );
  }

  // Read every asset before emitting anything, so a missing file fails
  // loudly instead of producing a half-built document.
  const contents = new Map<string, { asset: SukuAsset; text: string }>();
  for (const asset of entry.assets) {
    const name = basename(asset.path);
    contents.set(name, { asset, text: readAsset(loaded, asset.path) });
  }

  const used = new Set<string>();

  const result = html.replace(
    SCRIPT_REFERENCE,
    (raw: string, src?: string, href?: string) => {
      const url = src ?? href;
      if (!url) return raw;

      if (href !== undefined && !/\brel=["']?stylesheet/i.test(raw)) {
        const isPreload = /\brel=["']?modulepreload/i.test(raw);
        return isPreload && options.stripPreloads !== false ? "" : raw;
      }

      const found = contents.get(basename(stripQuery(url)));
      if (!found) return raw;

      used.add(basename(stripQuery(url)));
      return found.asset.type === "style"
        ? `<style>${escapeForStyle(found.text)}</style>`
        : `<script type="module">${escapeForScript(found.text)}</script>`;
    },
  );

  const unused = [...contents.keys()].filter((name) => !used.has(name));
  if (unused.length > 0) {
    throw new SukuServerError(
      `Entry "${entryId}" lists ${unused.join(", ")} in the manifest, but the document ` +
        `does not reference ${unused.length === 1 ? "it" : "them"}. The manifest and the ` +
        `build output disagree; rebuild rather than serving an incomplete document.`,
    );
  }

  return result;
}

/**
 * The document for an entry built with `assetBaseUrl` (Strategy A).
 *
 * Returned as built: the references are already absolute URLs. Pair it
 * with `resourceMeta()`, or the host's iframe will refuse the origin and
 * the UI will fail with nothing on the page to say why.
 */
export function resourceHtml(loaded: LoadedManifest, entryId: string): string {
  const entry = getEntry(loaded, entryId);
  return readAsset(loaded, entry.file);
}

/**
 * One document per entry, whichever strategy the build used.
 *
 * This is what most servers want: it inlines under Strategy B and
 * single-file, and returns the document unchanged under Strategy A.
 */
export function documentFor(
  loaded: LoadedManifest,
  entryId: string,
  options: InlineOptions = {},
): string {
  return loaded.manifest.assetBaseUrl
    ? resourceHtml(loaded, entryId)
    : inlineEntry(loaded, entryId, options);
}

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

function stripQuery(url: string): string {
  return (url.split("?")[0] ?? url).split("#")[0] ?? url;
}
