import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Resolved from the Vitest root rather than import.meta.url: under
// jsdom that is an http URL, not a file one.
const ROOT = `${resolve(process.cwd(), "examples/basic")}/`;
const BUILT = existsSync(`${ROOT}dist/suku-manifest.json`);

/**
 * The complete basic lifecycle, end to end.
 *
 * This is what §19's first example is for: one tool, one resource, and
 * every step between a tool call and a rendered document actually
 * happening — not asserted from the pieces.
 */
describe.skipIf(!BUILT)("the basic example", () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({ name: "suku-test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: "npx",
        args: ["tsx", resolve(process.cwd(), "reference/server/apps/basic.ts")],
        cwd: ROOT,
      }),
    );
  }, 120_000);

  afterAll(async () => {
    await client?.close();
  });

  it("registers exactly one UI resource", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((resource) => resource.uri)).toEqual([
      "ui://greeting-app/greeting",
    ]);
  });

  it("exposes the tool with its schema", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["greet"]);
    expect(tools[0]?.inputSchema?.properties).toHaveProperty("name");
  });

  it("points the tool at the resource", async () => {
    const { tools } = await client.listTools();
    const meta = tools[0]?._meta as { ui?: { resourceUri?: string } } | undefined;
    expect(meta?.ui?.resourceUri).toBe("ui://greeting-app/greeting");
  });

  it("returns structured content and a text fallback", async () => {
    const result = await client.callTool({
      name: "greet",
      arguments: { name: "Ada" },
    });

    expect(result.structuredContent).toEqual({
      message: "Hello, Ada.",
      language: "English",
      formal: false,
    });
    // A host that cannot render the UI shows this, and the model reads
    // it. A tool returning only structured content is invisible to both.
    expect(result.content).toEqual([{ type: "text", text: "Hello, Ada." }]);
  });

  it("honours the formal register", async () => {
    const result = await client.callTool({
      name: "greet",
      arguments: { name: "Ada", formal: true },
    });

    expect(result.structuredContent).toMatchObject({
      message: "Good afternoon, Ada.",
      formal: true,
    });
  });

  /**
   * Strategy B: the server inlines assets when it reads the resource,
   * so what the host receives is one self-contained document.
   */
  it("serves a self-contained document with no asset references", async () => {
    const { contents } = await client.readResource({
      uri: "ui://greeting-app/greeting",
    });

    // A resource content block is text or binary; this one must be text.
    const block = contents[0];
    const document = block && "text" in block ? block.text : undefined;
    expect(typeof document).toBe("string");
    expect(document).toContain("<!DOCTYPE html>");
    expect(document).toContain('<div id="root">');

    // Nothing left to fetch.
    expect(document).not.toMatch(/<script[^>]+src=/);
    expect(document).not.toMatch(/<link[^>]+rel="stylesheet"/);
  });

  it("serves the document under the MCP Apps MIME type", async () => {
    const { contents } = await client.readResource({
      uri: "ui://greeting-app/greeting",
    });
    expect(contents[0]?.mimeType).toContain("html");
  });
});
