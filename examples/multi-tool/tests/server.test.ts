import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Resolved from the Vitest root rather than import.meta.url: under
// jsdom that is an http URL, not a file one.
const ROOT = `${resolve(process.cwd(), "examples/multi-tool")}/`;
const BUILT = existsSync(`${ROOT}dist/suku-manifest.json`);

/**
 * Drives the real server.
 *
 * These SDK versions ship no in-memory transport, and a test that
 * reached into the server object would not exercise registration at
 * all — which is the part most likely to be wrong.
 */
describe.skipIf(!BUILT)("TypeScript server", () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({ name: "suku-test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: "npx",
        args: ["tsx", resolve(process.cwd(), "reference/server/apps/multi-tool.ts")],
        cwd: ROOT,
      }),
    );
  }, 120_000);

  afterAll(async () => {
    await client?.close();
  });

  it("registers one UI resource per tool", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri).sort()).toEqual([
      "ui://project-management/analytics",
      "ui://project-management/customers",
      "ui://project-management/projects",
      "ui://project-management/tickets",
    ]);
  });

  it("serves them with the MCP Apps media type", async () => {
    const { resources } = await client.listResources();
    for (const resource of resources) {
      expect(resource.mimeType, resource.uri).toBe("text/html;profile=mcp-app");
    }
  });

  it("points every tool at its resource through _meta.ui", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "get_analytics",
      "get_customers",
      "get_projects",
      "get_tickets",
    ]);

    for (const tool of tools) {
      const ui = (tool._meta as { ui?: { resourceUri?: string } } | undefined)?.ui;
      expect(ui?.resourceUri, tool.name).toMatch(/^ui:\/\/project-management\//);
    }
  });

  /** Visibility must sit inside `ui`; beside it, a host ignores it. */
  it("marks the app-only tool, and only that one", async () => {
    const { tools } = await client.listTools();
    const visibility = Object.fromEntries(
      tools.map((t) => [
        t.name,
        (t._meta as { ui?: { visibility?: string[] } } | undefined)?.ui?.visibility,
      ]),
    );

    expect(visibility["get_analytics"]).toEqual(["app"]);
    expect(visibility["get_projects"]).toEqual(["model", "app"]);
  });

  /**
   * A tool returning only structured content is invisible to a text-only
   * client and to the model deciding what to do next.
   */
  it("returns a text fallback alongside structured content", async () => {
    for (const [name, args] of [
      ["get_projects", {}],
      ["get_analytics", {}],
      ["get_tickets", {}],
      ["get_customers", {}],
    ] as const) {
      const result = await client.callTool({ name, arguments: args });
      const text = (result.content as Array<{ type: string; text?: string }>).find(
        (block) => block.type === "text",
      );

      expect(text?.text, name).toBeTruthy();
      expect(result.structuredContent, name).toBeDefined();
      // The text must be a summary, not the JSON repeated.
      expect(text?.text, name).not.toContain('{"');
    }
  });

  it("filters structured results by the tool's arguments", async () => {
    const result = await client.callTool({
      name: "get_projects",
      arguments: { status: "active" },
    });
    const { projects } = result.structuredContent as { projects: Array<{ status: string }> };

    expect(projects).toHaveLength(4);
    expect(projects.every((project) => project.status === "active")).toBe(true);
  });

  it("serves a self-contained document for every entry", async () => {
    const { resources } = await client.listResources();

    for (const resource of resources) {
      const read = await client.readResource({ uri: resource.uri });
      const html = (read.contents[0] as { text?: string }).text ?? "";

      expect(html, resource.uri).toContain('<div id="root">');
      expect(html, resource.uri).not.toMatch(/<script[^>]*\ssrc=/i);
      expect(html, resource.uri).not.toMatch(/<link[^>]*stylesheet/i);
      expect(html, resource.uri).not.toContain("assets/");
      // Exactly one script element: proof the escaping held.
      expect([...html.matchAll(/<\/script>/gi)], resource.uri).toHaveLength(1);
    }
  });

  it("ships no mock code or fixture data to the host", async () => {
    const { resources } = await client.listResources();
    for (const resource of resources) {
      const read = await client.readResource({ uri: resource.uri });
      const html = (read.contents[0] as { text?: string }).text ?? "";
      expect(html, resource.uri).not.toContain("@code4mk-dev/mcp-suku-mock");
    }
  });
});
