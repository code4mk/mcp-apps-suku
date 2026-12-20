import { createHash } from "node:crypto";
import { readdirSync, readFileSync, type Dirent } from "node:fs";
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

/**
 * A guard that makes a remote asset failure visible.
 *
 * Under Strategy A the app loads executable code from another origin. If
 * that origin is unreachable, blocked by the host's CSP, or serves a file
 * whose integrity hash no longer matches, the browser refuses the script
 * and the frame stays blank with nothing on the page to say why — the
 * exact failure 8.4 warns about.
 *
 * Resource errors do not bubble, so the listener is registered in the
 * capture phase. It is inline and tiny so it runs even when nothing else
 * loads, which is the only moment it matters.
 */
export function assetLoadGuard(): string {
  const script = `
(function () {
  function report(url) {
    var box = document.getElementById("suku-asset-error");
    if (!box) {
      box = document.createElement("div");
      box.id = "suku-asset-error";
      box.setAttribute("role", "alert");
      box.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;padding:16px;overflow:auto;" +
        "font:13px/1.5 ui-monospace,Menlo,monospace;background:#2b1416;color:#ffd7d7";
      box.textContent = "This UI could not load an asset it needs:";
      (document.body || document.documentElement).appendChild(box);
    }
    var line = document.createElement("div");
    line.style.cssText = "margin-top:8px;word-break:break-all";
    line.textContent = url;
    box.appendChild(line);
  }
  window.addEventListener("error", function (event) {
    var target = event.target;
    if (!target || target === window) return;
    var tag = target.tagName;
    if (tag !== "SCRIPT" && tag !== "LINK") return;
    report(target.src || target.href || "unknown asset");
  }, true);
})();`.trim();

  return `<script>${escapeScript(script)}</script>`;
}

/**
 * Insert the guard as the first thing in the document head, so it is
 * listening before any asset has had a chance to fail.
 */
export function addLoadGuard(html: string): string {
  if (html.includes("suku-asset-error")) return html;
  const head = /<head\b[^>]*>/i.exec(html);
  if (!head) return html;

  const at = head.index + head[0].length;
  return `${html.slice(0, at)}\n    ${assetLoadGuard()}${html.slice(at)}`;
}

export function escapeScript(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}

/**
 * Files in an entry's output that nothing will ever load.
 *
 * Without `assetBaseUrl` the served document is a self-contained
 * string: the HTML is inlined and handed to the host, and there is no
 * directory behind it. So an emitted file that the HTML does not
 * reference — a font or an image that Vite wrote out because it
 * exceeded `assetsInlineLimit`, and that only a `url(...)` inside the
 * CSS points at — resolves against nothing at runtime.
 *
 * Nothing errors. The stylesheet loads, the rule applies, the font
 * fails to fetch and the browser falls back. The first person to notice
 * is whoever knows what the typeface was supposed to be.
 *
 * `assets` lists what the HTML references and the server will inline;
 * anything else under the entry directory is unreachable.
 */
export function unreachableAssets(
  entryDir: string,
  outDir: string,
  assets: readonly AssetRef[],
): string[] {
  const reachable = new Set(assets.map((asset) => asset.path));
  const found: string[] = [];

  const walk = (dir: string): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(posix.join(outDir, dir), { withFileTypes: true, encoding: "utf8" });
    } catch {
      return;
    }
    for (const entry of entries) {
      const path = posix.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (path !== posix.join(entryDir, "index.html") && !reachable.has(path)) {
        found.push(path);
      }
    }
  };

  walk(entryDir);
  return found.sort();
}
