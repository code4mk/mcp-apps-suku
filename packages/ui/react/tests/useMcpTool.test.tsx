import type { CallToolResult } from "@code4mk-dev/mcp-suku-core";
import { act, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SukuProvider } from "../src/SukuProvider.js";
import { useMcpTool } from "../src/hooks/useMcpTool.js";
import { FakeApp, runtimeFor } from "./harness.js";

type Api = ReturnType<typeof useMcpTool<string>>;
let api: Api;

function ToolView() {
  api = useMcpTool("get_projects");
  return (
    <div>
      <span data-testid="loading">{String(api.loading)}</span>
      <span data-testid="data">{JSON.stringify(api.structured ?? null)}</span>
      <span data-testid="error">{api.error?.code ?? ""}</span>
    </div>
  );
}

function renderTool(app: FakeApp) {
  return render(
    <SukuProvider createRuntime={() => runtimeFor(app)}>
      <ToolView />
    </SukuProvider>,
  );
}

const ready = () => waitFor(() => expect(api).toBeDefined());

describe("useMcpTool", () => {
  it("moves through loading to data", async () => {
    const app = new FakeApp();
    app.toolResult = { content: [], structuredContent: { projects: [] } };
    renderTool(app);
    await ready();

    await act(async () => {
      await api.call({ status: "active" });
    });

    expect(screen.getByTestId("loading").textContent).toBe("false");
    expect(screen.getByTestId("data").textContent).toBe('{"projects":[]}');
    expect(app.toolCalls).toEqual([
      { name: "get_projects", args: { status: "active" } },
    ]);
  });

  it("exposes a failure as a SukuError and still rejects", async () => {
    const app = new FakeApp();
    app.toolError = new Error("upstream exploded");
    renderTool(app);
    await ready();

    await act(async () => {
      await expect(api.call({})).rejects.toMatchObject({
        code: "tool_call_failed",
      });
    });

    expect(screen.getByTestId("error").textContent).toBe("tool_call_failed");
    expect(screen.getByTestId("loading").textContent).toBe("false");
  });

  it("clears state on reset", async () => {
    const app = new FakeApp();
    app.toolResult = { content: [], structuredContent: { projects: [] } };
    renderTool(app);
    await ready();

    await act(async () => {
      await api.call({});
    });
    expect(screen.getByTestId("data").textContent).toBe('{"projects":[]}');

    act(() => api.reset());
    expect(screen.getByTestId("data").textContent).toBe("null");
  });

  /**
   * A slow first call must not overwrite a faster second one. This is
   * the bug that makes a filtered list show stale rows.
   */
  it("ignores a stale response from an overlapping call", async () => {
    const app = new FakeApp();
    const resolvers: Array<(r: CallToolResult) => void> = [];
    app.deferTool = (resolve) => resolvers.push(resolve);

    renderTool(app);
    await ready();

    let first: Promise<CallToolResult>;
    let second: Promise<CallToolResult>;
    act(() => {
      first = api.call({ q: "first" });
      second = api.call({ q: "second" });
    });

    await act(async () => {
      // Resolve the newer call first, then the older one.
      resolvers[1]?.({ content: [], structuredContent: { q: "second" } });
      resolvers[0]?.({ content: [], structuredContent: { q: "first" } });
      await Promise.all([first, second]);
    });

    expect(screen.getByTestId("data").textContent).toBe('{"q":"second"}');
  });

  it("does not set state after unmount", async () => {
    const app = new FakeApp();
    const resolvers: Array<(r: CallToolResult) => void> = [];
    app.deferTool = (resolve) => resolvers.push(resolve);

    const { unmount } = renderTool(app);
    await ready();

    let pending: Promise<CallToolResult>;
    act(() => {
      pending = api.call({});
    });

    unmount();

    // Resolving after unmount must not warn or throw.
    await act(async () => {
      resolvers[0]?.({ content: [] });
      await pending;
    });
  });

  it("keeps one state per hook instance", async () => {
    const app = new FakeApp();
    app.toolResult = { content: [], structuredContent: { ok: true } };

    function Two() {
      const a = useMcpTool("get_projects");
      const b = useMcpTool("get_projects");
      const [, force] = useState(0);
      return (
        <div>
          <button
            data-testid="go"
            onClick={() => {
              void a.call({}).then(() => force((n) => n + 1));
            }}
          />
          <span data-testid="a">{String(a.loading || a.data !== null)}</span>
          <span data-testid="b">{String(b.loading || b.data !== null)}</span>
        </div>
      );
    }

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <Two />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("a").textContent).toBe("false"));

    await act(async () => {
      screen.getByTestId("go").click();
    });

    expect(screen.getByTestId("a").textContent).toBe("true");
    expect(screen.getByTestId("b").textContent).toBe("false");
  });
});
