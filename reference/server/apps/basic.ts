import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

import { exampleDist } from "./dist.js";
import { loadManifest, toolMeta } from "../src/index.js";
import { registerSukuResources } from "../src/mcp.js";

/** The whole application logic, such as it is. */
function greet(name: string, formal: boolean): string {
  return formal ? `Good afternoon, ${name}.` : `Hello, ${name}.`;
}

/**
 * Build the server.
 *
 * Separated from the entry point so a test can drive it without a
 * process boundary.
 */
export function createServer(outDir: string): McpServer {
  const loaded = loadManifest(outDir);
  const server = new McpServer({ name: loaded.manifest.app, version: "0.1.0" });

  // Resources first: a tool pointing at a resource that was never
  // registered fails in the host, where it is hardest to diagnose.
  registerSukuResources(server, loaded);

  registerAppTool(
    server,
    "greet",
    {
      title: "Greet someone",
      description: "Greet a person, casually or formally.",
      inputSchema: z.object({
        name: z.string().describe("Who to greet."),
        formal: z.boolean().optional().describe("Use a formal register."),
      }),
      // Associates this tool with the UI resource the build produced.
      _meta: toolMeta(loaded, "greeting", { visibility: ["model", "app"] }),
    },
    ({ name, formal = false }) => {
      const message = greet(name, formal);
      return {
        // The text block is the fallback for a host that cannot render
        // the UI, and it is what the model reads. Not a formality.
        content: [{ type: "text", text: message }],
        structuredContent: { message, language: "English", formal },
      };
    },
  );

  return server;
}

if (import.meta.filename === process.argv[1]) {
  const server = createServer(exampleDist("basic"));
  await server.connect(new StdioServerTransport());
}
