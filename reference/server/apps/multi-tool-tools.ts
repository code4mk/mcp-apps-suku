import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  CUSTOMERS,
  analytics,
  describeAnalytics,
  describeCustomers,
  describeProjects,
  describeTickets,
  projectsByStatus,
  ticketsForProject,
} from "../../../examples/multi-tool/src/data.js";
import { toolMeta, type LoadedManifest } from "../src/index.js";

/**
 * Register the application's tools.
 *
 * Every tool returns both `structuredContent`, which the UI renders, and
 * a text block. The text is not a formality: a client that cannot render
 * the UI shows it, and the model reads it to decide what to do next. A
 * tool that returns only structured content is invisible to both.
 */
export function registerTools(server: McpServer, loaded: LoadedManifest): void {
  // Visible to the model and rendered as an app: the common case.
  registerAppTool(
    server,
    "get_projects",
    {
      title: "List projects",
      description: "List projects, optionally filtered by status.",
      inputSchema: z.object({
        status: z.enum(["active", "paused", "done"]).optional(),
      }),
      _meta: toolMeta(loaded, "projects", { visibility: ["model", "app"] }),
    },
    ({ status }) => {
      const projects = projectsByStatus(status);
      return {
        content: [{ type: "text", text: describeProjects(projects) }],
        structuredContent: { projects: [...projects] },
      };
    },
  );

  registerAppTool(
    server,
    "get_tickets",
    {
      title: "List tickets",
      description: "List open tickets, optionally for one project.",
      inputSchema: z.object({ projectId: z.string().optional() }),
      _meta: toolMeta(loaded, "tickets"),
    },
    ({ projectId }) => {
      const tickets = ticketsForProject(projectId);
      return {
        content: [{ type: "text", text: describeTickets(tickets) }],
        structuredContent: { tickets: [...tickets] },
      };
    },
  );

  // App-only: the UI refreshes this, and the model has no reason to call
  // it on its own, so it is not offered to the model.
  registerAppTool(
    server,
    "get_analytics",
    {
      title: "Project analytics",
      description: "Counts across all projects. Called by the analytics view.",
      inputSchema: z.object({}),
      // App-only: visibility lives inside `ui`, not beside it.
      _meta: toolMeta(loaded, "analytics", { visibility: ["app"] }),
    },
    () => {
      const value = analytics();
      return {
        content: [{ type: "text", text: describeAnalytics(value) }],
        structuredContent: value,
      };
    },
  );

  registerAppTool(
    server,
    "get_customers",
    {
      title: "List customers",
      description: "List customers and their plans.",
      inputSchema: z.object({}),
      _meta: toolMeta(loaded, "customers"),
    },
    () => ({
      content: [{ type: "text", text: describeCustomers(CUSTOMERS) }],
      structuredContent: { customers: [...CUSTOMERS] },
    }),
  );
}
