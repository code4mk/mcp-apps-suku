import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  type McpUiAppResourceConfig,
} from "@modelcontextprotocol/ext-apps/server";
import type { McpUiResourceMeta, McpUiToolMeta } from "@modelcontextprotocol/ext-apps";
import type { McpServer } from "@modelcontextprotocol/server";

import { documentFor, type InlineOptions } from "./inline.js";
import { getEntry, type LoadedManifest } from "./manifest.js";
import {
  entryIds,
  resourceMeta,
  type ResourceMetaOptions,
  type SukuResourceMeta,
  type SukuToolMeta,
} from "./resource.js";

/**
 * A compile-time check that the structural metadata `resource.ts` builds
 * is assignable to the SDK's own type. If the SDK renames a CSP field,
 * this fails to compile instead of emitting metadata a host ignores.
 */
const _metaIsCompatible: McpUiResourceMeta = {} as SukuResourceMeta;
void _metaIsCompatible;

/** The same check for tool metadata, where `_meta` is an open record
 * and would otherwise accept a misplaced field without complaint. */
const _toolMetaIsCompatible: McpUiToolMeta = {} as SukuToolMeta["ui"];
void _toolMetaIsCompatible;

export interface RegisterOptions extends ResourceMetaOptions, InlineOptions {
  /** Defaults to the entry id. */
  readonly title?: string;
  readonly description?: string;
}

/**
 * Register one entry's UI resource with the official SDK helper.
 *
 * The document is built on read, not at registration: under Strategy B
 * the assets are inlined when the host asks for the resource, which is
 * what keeps the build artifact per-tool and inspectable.
 */
export function registerSukuResource(
  server: Pick<McpServer, "registerResource">,
  loaded: LoadedManifest,
  entryId: string,
  options: RegisterOptions = {},
): void {
  const entry = getEntry(loaded, entryId);
  const meta = resourceMeta(loaded, options);

  // registerAppResource supplies the MCP Apps MIME type itself; setting
  // it here would be a second source of truth for the same value.
  const config: McpUiAppResourceConfig = {
    ...(options.description === undefined ? {} : { description: options.description }),
    ...(Object.keys(meta).length > 0 ? { _meta: { ui: meta as McpUiResourceMeta } } : {}),
  };

  registerAppResource(
    server,
    options.title ?? entryId,
    entry.resourceUri,
    config,
    (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: RESOURCE_MIME_TYPE,
          text: documentFor(loaded, entryId, options),
        },
      ],
    }),
  );
}

/** Register every entry in the manifest. */
export function registerSukuResources(
  server: Pick<McpServer, "registerResource">,
  loaded: LoadedManifest,
  options: RegisterOptions = {},
): string[] {
  const ids = entryIds(loaded);
  for (const id of ids) registerSukuResource(server, loaded, id, options);
  return ids;
}

export { RESOURCE_MIME_TYPE };
