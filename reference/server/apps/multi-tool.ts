import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

import { exampleDist } from "./dist.js";
import { createServer, entryIds } from "./multi-tool-server.js";

/**
 * A complete MCP Apps server over Suku build output.
 *
 * The manifest is the only thing connecting the two halves: it says
 * which entries exist, where their documents are, and which assets each
 * needs. Nothing here scans directories or parses HTML.
 */
const outDir = exampleDist("multi-tool");
const { server, loaded } = createServer(outDir);

console.error(
  `[suku] ${loaded.manifest.app}: ${entryIds(loaded).length} UI resources ` +
    `(${entryIds(loaded).join(", ")})`,
);

await server.connect(new StdioServerTransport());
