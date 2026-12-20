import {
  BridgeTransport,
  createSukuRuntime,
  type CallToolResult,
  type McpUiHostContext,
  type SukuRuntime,
  type Tool,
} from "@code4mk-dev/mcp-suku-core";
import { SukuProvider, useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { AppEventMap } from "@modelcontextprotocol/ext-apps";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineMocks } from "../src/defineMocks.js";
import { MockSukuProvider } from "../src/react.js";
import { createMockRuntime } from "../src/runtime.js";
import type { MockRuntime } from "../src/runtime.js";

afterEach(cleanup);

/**
 * One component, written with no awareness of which transport it runs
 * on. This is the claim the whole design rests on, so it is tested
 * against both rather than asserted in prose.
 */
function ProjectsView() {
  const invocation = useToolInvocation();
  const { call, loading, error, data } = useMcpTool("refresh_projects");

  if (!invocation) return <span data-testid="out">standalone</span>;

  const initial = invocation.result?.structuredContent as
    | { projects: Array<{ id: string }> }
    | undefined;
  const refreshed = data?.structuredContent as
    | { projects: Array<{ id: string }> }
    | undefined;
  const shown = refreshed ?? initial;

  return (
    <div>
      <span data-testid="out">
        {invocation.toolName}:{shown?.projects.map((p) => p.id).join(",") ?? ""}
      </span>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="error">{error ? "failed" : ""}</span>
      <button data-testid="refresh" onClick={() => void call({}).catch(() => {})} />
    </div>
  );
}

const FIXTURES = defineMocks({
  invocation: { toolName: "get_projects", input: { status: "active" } },
  tools: {
    get_projects: { structuredContent: { projects: [{ id: "p1" }] } },
    refresh_projects: { structuredContent: { projects: [{ id: "p2" }] } },
  },
  scenarios: {
    failing: {
      tools: {
        refresh_projects: { isError: true, content: [{ type: "text", text: "nope" }] },
      },
    },
  },
});

/** A fake host that replays the same data over the real bridge. */
function bridgeRuntime(): SukuRuntime {
  const listeners = new Map<string, Set<(p: never) => void>>();
  const tool: Tool = { name: "get_projects", inputSchema: { type: "object" } };
  const context: McpUiHostContext = { toolInfo: { id: 1, tool } };

  const app = {
    async connect(): Promise<void> {
      for (const handler of listeners.get("toolinput") ?? []) {
        (handler as (p: AppEventMap["toolinput"]) => void)({
          arguments: { status: "active" },
        });
      }
      for (const handler of listeners.get("toolresult") ?? []) {
        (handler as (p: AppEventMap["toolresult"]) => void)({
          content: [],
          structuredContent: { projects: [{ id: "p1" }] },
        });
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
      return { content: [], structuredContent: { projects: [{ id: "p2" }] } };
    },
  };

  return createSukuRuntime({
    transport: new BridgeTransport({ app: app as never }),
  });
}

describe("mock and bridge parity", () => {
  it("renders identically on the mock transport", async () => {
    render(
      <MockSukuProvider mocks={FIXTURES}>
        <ProjectsView />
      </MockSukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );
  });

  it("renders identically on the real bridge, with no component change", async () => {
    render(
      <SukuProvider createRuntime={bridgeRuntime}>
        <ProjectsView />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );
  });

  it("handles a follow-up call the same way on both", async () => {
    for (const [label, element] of [
      [
        "mock",
        <MockSukuProvider key="m" mocks={FIXTURES}>
          <ProjectsView />
        </MockSukuProvider>,
      ],
      [
        "bridge",
        <SukuProvider key="b" createRuntime={bridgeRuntime}>
          <ProjectsView />
        </SukuProvider>,
      ],
    ] as const) {
      render(element);
      await waitFor(() =>
        expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
      );

      screen.getByTestId("refresh").click();
      await waitFor(
        () => expect(screen.getByTestId("out").textContent).toBe("get_projects:p2"),
        { timeout: 1000 },
      );
      expect(screen.getByTestId("error").textContent, label).toBe("");
      cleanup();
    }
  });
});

describe("MockSukuProvider", () => {
  it("survives Strict Mode", async () => {
    const built: MockRuntime[] = [];
    render(
      <StrictMode>
        <MockSukuProvider mocks={FIXTURES} onRuntime={(r) => built.push(r)}>
          <ProjectsView />
        </MockSukuProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );
    expect(built.length).toBeGreaterThanOrEqual(2);
    expect(built.at(-1)?.status).toBe("ready");
  });

  it("exposes the runtime for assertions", async () => {
    const seen = vi.fn<(r: MockRuntime) => void>();
    render(
      <MockSukuProvider mocks={FIXTURES} onRuntime={seen}>
        <ProjectsView />
      </MockSukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );

    const runtime = seen.mock.calls.at(-1)?.[0];
    screen.getByTestId("refresh").click();
    await waitFor(() => expect(runtime?.calls("refresh_projects")).toHaveLength(1));
  });

  it("drives an error state from a scenario, with no component change", async () => {
    render(
      <MockSukuProvider mocks={FIXTURES} scenario="failing">
        <ProjectsView />
      </MockSukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );

    screen.getByTestId("refresh").click();
    await waitFor(() => expect(screen.getByTestId("error").textContent).toBe("failed"));
  });

  it("holds a loading state open with latency never", async () => {
    render(
      <MockSukuProvider mocks={FIXTURES} latency="never">
        <ProjectsView />
      </MockSukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("out").textContent).toBe("get_projects:p1"),
    );

    screen.getByTestId("refresh").click();
    await waitFor(() => expect(screen.getByTestId("loading").textContent).toBe("true"));

    // Still loading a moment later: the state can be styled at leisure.
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.getByTestId("loading").textContent).toBe("true");
  });
});

describe("results pass the same validation as real results", () => {
  /**
   * A fixture no real server could produce must fail in development.
   *
   * This is the mock layer's purpose stated as a test: if the mock
   * accepted shapes the bridge rejects, a UI could be built against one
   * and break against the other — and the break would only appear
   * against a live server, which is the moment the mock exists to move
   * earlier.
   */
  const BAD: Array<[string, unknown, RegExp]> = [
    ["content that is not an array", { content: { type: "text" } }, /not an array/],
    ["a text block with no text", { content: [{ type: "text" }] }, /no "text" string/],
    ["a block with no type", { content: [{ text: "hi" }] }, /no "type" string/],
    ["structuredContent as an array", { structuredContent: [1] }, /not an object/],
  ];

  /** A bridge whose "server" answers with whatever it is given. */
  function bridgeReturning(result: unknown): SukuRuntime {
    const app = {
      async connect(): Promise<void> {},
      async close(): Promise<void> {},
      addEventListener(): void {},
      removeEventListener(): void {},
      getHostContext: () => undefined,
      getHostCapabilities: () => ({}),
      async callServerTool(): Promise<CallToolResult> {
        return result as CallToolResult;
      },
    };
    return createSukuRuntime({ transport: new BridgeTransport({ app: app as never }) });
  }

  it.each(BAD)("both transports reject %s", async (_label, fixture, expected) => {
    const mock = createMockRuntime({
      mocks: { tools: { broken: fixture as never } },
      latency: 0,
    });
    await mock.initialize();
    await expect(mock.callTool("broken", {})).rejects.toThrow(expected);

    const bridge = bridgeReturning(fixture);
    await bridge.initialize();
    await expect(bridge.callTool("broken", {})).rejects.toThrow(expected);
  });

  /**
   * `isError` is the one place the two differ, and deliberately.
   *
   * The bridge rejects a non-boolean, because a server is not typed by
   * this project's TypeScript and a stray value there decides whether a
   * UI shows an error. A fixture is typed — `SukuFixture["isError"]` is
   * `boolean`, so a non-boolean is already a compile error — and the
   * mock normalises it to a real boolean, producing a result that is
   * valid by the time it is checked.
   *
   * That is the mock being *stricter* in types and more forgiving at
   * runtime about a value it has already constrained, not the mock
   * accepting a shape the bridge would refuse.
   */
  it("differs only on isError, where the fixture type already decides", async () => {
    const bridge = bridgeReturning({ content: [], isError: "yes" });
    await bridge.initialize();
    await expect(bridge.callTool("broken", {})).rejects.toThrow(/not a boolean/);

    const mock = createMockRuntime({
      mocks: { tools: { broken: { content: [], isError: "yes" } as never } },
      latency: 0,
    });
    await mock.initialize();
    // Normalised to `true`, so it behaves as the error fixture it is.
    await expect(mock.callTool("broken", {})).rejects.toThrow(/failed/);
  });
});
