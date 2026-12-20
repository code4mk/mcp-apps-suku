import { McpServer } from "@modelcontextprotocol/server";

import { entryIds, loadManifest, type LoadedManifest } from "../src/index.js";
import { registerSukuResources } from "../src/mcp.js";
import { registerTools } from "./multi-tool-tools.js";

export interface CreatedServer {
  readonly server: McpServer;
  readonly loaded: LoadedManifest;
}

/**
 * Build the server.
 *
 * Separated from the entry point so a test can drive it without a
 * process boundary, and so a different transport can host it.
 */
export function createServer(outDir: string): CreatedServer {
  const loaded = loadManifest(outDir);

  const server = new McpServer({ name: loaded.manifest.app, version: "0.1.0" });

  // Resources first: a tool pointing at a resource that was never
  // registered fails in the host, where it is hardest to diagnose.
  registerSukuResources(server, loaded, { prefersBorder: true });
  registerTools(server, loaded);

  return { server, loaded };
}

export { entryIds };
