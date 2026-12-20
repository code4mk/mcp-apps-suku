import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import {
  BridgeTransport,
  createSukuRuntime,
  type CallToolResult,
  type McpUiHostContext,
  type SukuRuntime,
  type Tool,
} from "@code4mk-dev/mcp-suku-core";
import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";
import { SukuProvider } from "@code4mk-dev/mcp-suku-react";
import type { AppEventMap } from "@modelcontextprotocol/ext-apps";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import mocks from "../src/mocks/index.js";
import { Projects } from "../src/tools/projects/view.jsx";
import { Tickets } from "../src/tools/tickets/view.jsx";

// Resolved from the Vitest root rather than import.meta.url: under
// jsdom that is an http URL, not a file one.
const ROOT = `${resolve(process.cwd(), "examples/multi-tool")}/`;
const BUILT = existsSync(`${ROOT}dist/suku-manifest.json`);

afterEach(cleanup);

/** A runtime that replays one real tool result through the real bridge. */
function runtimeForResult(toolName: string, result: CallToolResult): SukuRuntime {
  const listeners = new Map<string, Set<(payload: never) => void>>();
  const tool: Tool = { name: toolName, inputSchema: { type: "object" } };
  const context: McpUiHostContext = { toolInfo: { id: 1, tool } };

  const app = {
    async connect(): Promise<void> {
      for (const handler of listeners.get("toolresult") ?? []) {
        (handler as (p: AppEventMap["toolresult"]) => void)(
          result as AppEventMap["toolresult"],
        );
      }
    },
    async close(): Promise<void> {},
    addEventListener(event: string, handler: (p: never) => void): void {
      const set = listeners.get(event) ?? new Set();
      set.add(handler);
      listeners.set(event, set);
    },
    removeEventListener(event: string, handler: (p: never) => void): void {
      listeners.get(event)?.delete(handler);
    },
    getHostContext: () => context,
    getHostCapabilities: () => ({}),
    async callServerTool(): Promise<CallToolResult> {
      return result;
    },
  };

  return createSukuRuntime({ transport: new BridgeTransport({ app: app as never }) });
}

/**
 * The claim the mock layer rests on, checked against a real server.
 *
 * Unit parity (mock transport versus bridge transport) is covered in the
 * mock package. What that cannot catch is **fixture drift**: fixtures
 * that no longer match what the server actually returns. Rendering the
 * same component from both and comparing the DOM does catch it.
 */
describe.skipIf(!BUILT)("fixtures match the real server", () => {
  let client: Client;

  beforeAll(async () => {
    client = new Client({ name: "suku-parity", version: "0.0.0" });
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

  async function renderBoth(
    toolName: "get_projects" | "get_tickets",
    args: Record<string, unknown>,
    ui: React.ReactElement,
    expected: string,
  ): Promise<{ mocked: string; served: string }> {
    // 1. Driven by fixtures, as a developer sees it with no server.
    render(
      <MockSukuProvider
        mocks={mocks}
        invocation={{ toolName, input: args }}
      >
        {ui}
      </MockSukuProvider>,
    );
    await waitFor(() => expect(screen.getByText(expected)).toBeDefined());
    const mocked = document.body.innerHTML;
    cleanup();

    // 2. Driven by what the server actually returned.
    const result = (await client.callTool({
      name: toolName,
      arguments: args,
    })) as CallToolResult;

    render(
      <SukuProvider createRuntime={() => runtimeForResult(toolName, result)}>
        {ui}
      </SukuProvider>,
    );
    await waitFor(() => expect(screen.getByText(expected)).toBeDefined());
    const served = document.body.innerHTML;
    cleanup();

    return { mocked, served };
  }

  it("renders projects identically from fixtures and from the server", async () => {
    const { mocked, served } = await renderBoth(
      "get_projects",
      { status: "active" },
      <Projects />,
      "Atlas",
    );
    expect(mocked).toBe(served);
  }, 60_000);

  it("renders tickets identically from fixtures and from the server", async () => {
    const { mocked, served } = await renderBoth(
      "get_tickets",
      { projectId: "p-1" },
      <Tickets />,
      /Search times out/,
    );
    expect(mocked).toBe(served);
  }, 60_000);

  /** The check above is only meaningful if drift would actually fail it. */
  it("would notice if a fixture drifted from the server", async () => {
    const result = (await client.callTool({
      name: "get_projects",
      arguments: { status: "active" },
    })) as CallToolResult;

    render(
      <MockSukuProvider
        mocks={{
          ...mocks,
          tools: {
            ...mocks.tools,
            get_projects: { structuredContent: { projects: [] } },
          },
        }}
        invocation={{ toolName: "get_projects", input: { status: "active" } }}
      >
        <Projects />
      </MockSukuProvider>,
    );
    await waitFor(() => expect(screen.getByText("No projects match.")).toBeDefined());
    const drifted = document.body.innerHTML;
    cleanup();

    render(
      <SukuProvider createRuntime={() => runtimeForResult("get_projects", result)}>
        <Projects />
      </SukuProvider>,
    );
    await waitFor(() => expect(screen.getByText("Atlas")).toBeDefined());
    const served = document.body.innerHTML;

    expect(drifted).not.toBe(served);
  }, 60_000);
});
