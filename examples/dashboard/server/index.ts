import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

import {
  TEAM,
  describeOverview,
  describeRevenue,
  describeTeam,
  overviewFor,
  revenueFor,
} from "../src/mocks/data.js";
import { loadManifest, registerSukuResources, toolMeta } from "./deps.js";

/**
 * Three tools, three UI resources.
 *
 * The data module is shared with the fixtures on purpose: this example
 * is about UI complexity, not about having two copies of invented data
 * that can drift apart.
 */
export function createServer(outDir: string): McpServer {
  const loaded = loadManifest(outDir);
  const server = new McpServer({ name: loaded.manifest.app, version: "0.1.0" });

  registerSukuResources(server, loaded);

  registerAppTool(
    server,
    "get_overview",
    {
      title: "Operations overview",
      description: "Service metrics and open incidents for a time window.",
      inputSchema: z.object({
        window: z.enum(["24h", "7d", "30d"]).optional(),
      }),
      _meta: toolMeta(loaded, "overview", { visibility: ["model", "app"] }),
    },
    ({ window = "7d" }) => ({
      content: [{ type: "text", text: describeOverview(window) }],
      structuredContent: overviewFor(window),
    }),
  );

  registerAppTool(
    server,
    "get_revenue",
    {
      title: "Revenue",
      description: "Monthly revenue, optionally for one plan.",
      inputSchema: z.object({
        plan: z.enum(["free", "team", "enterprise"]).optional(),
      }),
      _meta: toolMeta(loaded, "revenue", { visibility: ["model", "app"] }),
    },
    ({ plan }) => ({
      content: [{ type: "text", text: describeRevenue(plan) }],
      structuredContent: revenueFor(plan),
    }),
  );

  registerAppTool(
    server,
    "get_team",
    {
      title: "Team",
      description: "Who is on the team and who is on call.",
      inputSchema: z.object({}),
      _meta: toolMeta(loaded, "team", { visibility: ["model", "app"] }),
    },
    () => ({
      content: [{ type: "text", text: describeTeam() }],
      structuredContent: { members: TEAM },
    }),
  );

  return server;
}

if (import.meta.filename === process.argv[1]) {
  const server = createServer(new URL("../dist/", import.meta.url).pathname);
  await server.connect(new StdioServerTransport());
}
