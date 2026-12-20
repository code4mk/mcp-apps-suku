import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

import { createServer, entryIds } from "./createServer.js";

/**
 * A complete MCP Apps server over Suku build output.
 *
 * The manifest is the only thing connecting the two halves: it says
 * which entries exist, where their documents are, and which assets each
 * needs. Nothing here scans directories or parses HTML.
 */
const outDir = new URL("../dist/", import.meta.url).pathname;
const { server, loaded } = createServer(outDir);

console.error(
  `[suku] ${loaded.manifest.app}: ${entryIds(loaded).length} UI resources ` +
    `(${entryIds(loaded).join(", ")})`,
);

await server.connect(new StdioServerTransport());
