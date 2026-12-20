import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { render, screen } from "@testing-library/react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import mocks from "../src/mocks/index.js";
import { ProjectAdminView } from "../src/app/view.jsx";

const ROOT = `${resolve(process.cwd(), "examples/shared-ui")}/`;
const BUILT = existsSync(`${ROOT}dist/suku-manifest.json`);

function show(scenario?: string): void {
  render(
    <MockSukuProvider mocks={mocks} latency={0} {...(scenario ? { scenario } : {})}>
      <ProjectAdminView />
    </MockSukuProvider>,
  );
}

/**
 * The acceptance test for `useToolInvocation()` (§10.4).
 *
 * Three tools render one resource, so the tool's identity is the only
 * thing that decides what appears. Two of the three results even
 * contain a project, so the UI cannot infer it from the shape.
 */
describe("one UI, three tools", () => {
  it("renders the detail view when get_project opened it", async () => {
    show();
    expect(await screen.findByText("Atlas")).toBeTruthy();
    expect(screen.getByText("Viewing")).toBeTruthy();
  });

  it("renders the updated view when update_project opened it", async () => {
    show("updated");
    expect(await screen.findByText("Updated")).toBeTruthy();
    expect(screen.getByText(/Changed status\./)).toBeTruthy();
  });

  it("renders the deleted view when delete_project opened it", async () => {
    show("deleted");
    expect(await screen.findByText("Deleted", { selector: "h1" })).toBeTruthy();
    expect(screen.getByText("p-1")).toBeTruthy();
  });

  /** A tool pointed at this resource with no branch here. */
  it("says so for a tool it does not know", async () => {
    show("unknown");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/archive_project/);
  });

  it("waits when there is no invocation at all", async () => {
    show("standalone");
    expect(await screen.findByText(/Waiting for a tool call/)).toBeTruthy();
  });
});

describe.skipIf(!BUILT)("the server maps three tools to one resource", () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({ name: "suku-test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: "npx",
        args: ["tsx", `${ROOT}server/index.ts`],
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
      "ui://project-admin/project-management",
    ]);
  });

  /** The many-to-one mapping, asserted on the wire. */
  it("points all three tools at it", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "delete_project",
      "get_project",
      "update_project",
    ]);

    for (const tool of tools) {
      const meta = tool._meta as { ui?: { resourceUri?: string } } | undefined;
      expect(meta?.ui?.resourceUri, tool.name).toBe(
        "ui://project-admin/project-management",
      );
    }
  });

  it("returns a different result shape per tool", async () => {
    const read = await client.callTool({
      name: "get_project",
      arguments: { projectId: "p-1" },
    });
    expect(read.structuredContent).toHaveProperty("project");

    const updated = await client.callTool({
      name: "update_project",
      arguments: { projectId: "p-1", status: "done" },
    });
    expect(updated.structuredContent).toHaveProperty("changed", ["status"]);

    const deleted = await client.callTool({
      name: "delete_project",
      arguments: { projectId: "p-2" },
    });
    expect(deleted.structuredContent).toEqual({ deleted: true, projectId: "p-2" });
  });

  it("reports a missing project as a tool error", async () => {
    const result = await client.callTool({
      name: "get_project",
      arguments: { projectId: "nope" },
    });
    expect(result.isError).toBe(true);
  });
});
