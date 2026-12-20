import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

import { loadManifest, registerSukuResources, toolMeta } from "./deps.js";

interface Project {
  id: string;
  name: string;
  status: "active" | "paused" | "done";
  owner: string;
}

/** Invented data; this example has no database. */
const PROJECTS = new Map<string, Project>([
  ["p-1", { id: "p-1", name: "Atlas", status: "active", owner: "ren" }],
  ["p-2", { id: "p-2", name: "Borealis", status: "paused", owner: "kai" }],
]);

/**
 * Three tools, one UI resource.
 *
 * The many-to-one mapping lives here: every `toolMeta` call names the
 * same entry, so all three tools point at the same `resourceUri`. The
 * UI then branches on `invocation.toolName` to know which one opened
 * it — see `src/app/view.tsx`.
 */
export function createServer(outDir: string): McpServer {
  const loaded = loadManifest(outDir);
  const server = new McpServer({ name: loaded.manifest.app, version: "0.1.0" });

  registerSukuResources(server, loaded);

  // The one entry all three tools share.
  const ui = () => toolMeta(loaded, "project-management", { visibility: ["model", "app"] });

  registerAppTool(
    server,
    "get_project",
    {
      title: "Get a project",
      description: "Look up one project by id.",
      inputSchema: z.object({ projectId: z.string() }),
      _meta: ui(),
    },
    ({ projectId }) => {
      const project = PROJECTS.get(projectId);
      if (!project) {
        return {
          isError: true,
          content: [{ type: "text", text: `No project "${projectId}".` }],
        };
      }
      return {
        content: [
          { type: "text", text: `${project.name} — ${project.status}, owned by ${project.owner}.` },
        ],
        structuredContent: { project },
      };
    },
  );

  registerAppTool(
    server,
    "update_project",
    {
      title: "Update a project",
      description: "Change a project's name or status.",
      inputSchema: z.object({
        projectId: z.string(),
        name: z.string().optional(),
        status: z.enum(["active", "paused", "done"]).optional(),
      }),
      _meta: ui(),
    },
    ({ projectId, name, status }) => {
      const project = PROJECTS.get(projectId);
      if (!project) {
        return {
          isError: true,
          content: [{ type: "text", text: `No project "${projectId}".` }],
        };
      }

      const changed: string[] = [];
      if (name !== undefined && name !== project.name) {
        project.name = name;
        changed.push("name");
      }
      if (status !== undefined && status !== project.status) {
        project.status = status;
        changed.push("status");
      }

      return {
        content: [
          {
            type: "text",
            text:
              changed.length === 0
                ? `${project.name} was already up to date.`
                : `${project.name}: changed ${changed.join(", ")}.`,
          },
        ],
        structuredContent: { project, changed },
      };
    },
  );

  registerAppTool(
    server,
    "delete_project",
    {
      title: "Delete a project",
      description: "Remove a project.",
      inputSchema: z.object({ projectId: z.string() }),
      _meta: ui(),
    },
    ({ projectId }) => {
      const existed = PROJECTS.delete(projectId);
      if (!existed) {
        return {
          isError: true,
          content: [{ type: "text", text: `No project "${projectId}".` }],
        };
      }
      return {
        content: [{ type: "text", text: `Deleted ${projectId}.` }],
        structuredContent: { deleted: true, projectId },
      };
    },
  );

  return server;
}

if (import.meta.filename === process.argv[1]) {
  const server = createServer(new URL("../dist/", import.meta.url).pathname);
  await server.connect(new StdioServerTransport());
}
