import { getEntry, SukuServerError, type LoadedManifest } from "./manifest.js";

/**
 * The subset of the SDK's `McpUiResourceMeta` Suku emits.
 *
 * Declared structurally so reading a manifest and building resource
 * metadata needs no MCP SDK dependency. `mcp.ts` checks it against the
 * real type, so a drift in the SDK fails the build here.
 */
export interface SukuResourceCsp {
  connectDomains?: string[];
  resourceDomains?: string[];
}

export interface SukuResourceMeta {
  csp?: SukuResourceCsp;
  prefersBorder?: boolean;
}

export interface ResourceMetaOptions {
  /** Origins the UI may fetch from: APIs it calls at runtime. */
  readonly connectDomains?: readonly string[];
  /** Extra script/style/image origins, beyond the asset origin. */
  readonly resourceDomains?: readonly string[];
  readonly prefersBorder?: boolean;
}

/**
 * Build the resource `_meta.ui` a Suku entry needs.
 *
 * Under Strategy A this is **not optional**. Three separate controls must
 * all permit the asset origin, and they are frequently confused:
 *
 * - This resource CSP decides whether the iframe may load from the origin.
 * - CORS headers **from the asset origin** decide whether a module script
 *   may be read once loaded.
 * - The host's own domain allowlist may refuse a remote origin outright.
 *
 * A CSP served by the asset origin governs that origin's own pages and
 * has no bearing on the iframe. Getting one right and missing another
 * produces the same blank frame, so the build fails rather than letting
 * a server register a resource that cannot load its own code.
 */
export function resourceMeta(
  loaded: LoadedManifest,
  options: ResourceMetaOptions = {},
): SukuResourceMeta {
  const resourceDomains = new Set(options.resourceDomains ?? []);

  const base = loaded.manifest.assetBaseUrl;
  if (base) {
    let origin: string;
    try {
      origin = new URL(base).origin;
    } catch (cause) {
      throw new SukuServerError(
        `The manifest's assetBaseUrl ${JSON.stringify(base)} is not a valid URL, so the ` +
          `resource CSP cannot name its origin. Rebuild with a valid absolute URL.`,
        { cause },
      );
    }
    resourceDomains.add(origin);
  }

  const csp: SukuResourceCsp = {};
  if (options.connectDomains && options.connectDomains.length > 0) {
    csp.connectDomains = [...options.connectDomains].sort();
  }
  if (resourceDomains.size > 0) {
    csp.resourceDomains = [...resourceDomains].sort();
  }

  const meta: SukuResourceMeta = {};
  if (Object.keys(csp).length > 0) meta.csp = csp;
  if (options.prefersBorder !== undefined) meta.prefersBorder = options.prefersBorder;
  return meta;
}

/** Every entry id in the manifest, sorted. */
export function entryIds(loaded: LoadedManifest): string[] {
  return Object.keys(loaded.manifest.entries).sort();
}

export function resourceUriFor(loaded: LoadedManifest, entryId: string): string {
  return getEntry(loaded, entryId).resourceUri;
}

/** The official values. Do not invent others; hosts ignore what they do not know. */
export type SukuToolVisibility = "model" | "app";

export interface ToolMetaOptions {
  /**
   * Who may call the tool. Omitted means the host's default.
   *
   * `["app"]` is for a tool the UI calls and the model has no reason to:
   * offering it to the model adds a choice that can only be made wrongly.
   */
  readonly visibility?: readonly SukuToolVisibility[];
}

/**
 * A type alias, not an interface: the SDK's `_meta` requires an index
 * signature, and an interface has no implicit one.
 */
export type SukuToolMeta = {
  ui: {
    resourceUri: string;
    visibility?: SukuToolVisibility[];
  };
  [key: string]: unknown;
};

/**
 * The `_meta` a tool needs to point at its UI resource.
 *
 * `ui.resourceUri` is the preferred spelling; the deprecated flat
 * `ui/resourceUri` form is not emitted. Visibility belongs inside `ui`
 * too — at the top level of `_meta` it is silently ignored, and since
 * `_meta` is an open record nothing catches that at compile time.
 */
export function toolMeta(
  loaded: LoadedManifest,
  entryId: string,
  options: ToolMetaOptions = {},
): SukuToolMeta {
  const ui: SukuToolMeta["ui"] = { resourceUri: resourceUriFor(loaded, entryId) };
  if (options.visibility) ui.visibility = [...options.visibility];
  return { ui };
}
