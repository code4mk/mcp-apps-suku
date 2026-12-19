import { render, screen, waitFor } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it } from "vitest";

import { SukuProvider } from "../src/SukuProvider.js";
import { useToolInvocation } from "../src/hooks/useToolInvocation.js";
import { FakeApp, hostContextWithTool, runtimeFor } from "./harness.js";

function InvocationView() {
  const invocation = useToolInvocation();
  if (!invocation) return <span data-testid="view">none</span>;
  return (
    <span data-testid="view">
      {invocation.toolName}:
      {JSON.stringify(invocation.result?.structuredContent ?? null)}
    </span>
  );
}

/** Counts renders, to prove the snapshot reference is stable. */
let renders = 0;
function CountingView() {
  renders += 1;
  const invocation = useToolInvocation();
  return <span data-testid="name">{invocation?.toolName ?? "none"}</span>;
}

describe("useToolInvocation", () => {
  /**
   * The race, carried all the way to a component. The host dispatched
   * its result during connect, long before this component mounted, and
   * the SDK does not replay. Only the runtime's buffer makes it visible.
   */
  it("renders a result dispatched before the component existed", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    app.onConnected = () => {
      app.dispatch("toolresult", {
        content: [],
        structuredContent: { projects: [{ id: "p1" }] },
      });
    };

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <InvocationView />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("view").textContent).toBe(
        'get_projects:{"projects":[{"id":"p1"}]}',
      ),
    );
  });

  it("returns null when no tool call produced the view", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark" } });
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <InvocationView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("view").textContent).toBe("none"));
  });

  it("re-renders when the host sends an updated result", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <InvocationView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("view").textContent).toContain("get_projects"));

    act(() => {
      app.dispatch("toolresult", { content: [], structuredContent: { n: 2 } });
    });

    expect(screen.getByTestId("view").textContent).toBe('get_projects:{"n":2}');
  });

  /** A shared UI resource must be able to tell its tools apart. */
  it("distinguishes tools behind one shared resource", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_project") });
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <InvocationView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("view").textContent).toContain("get_project"));

    act(() => {
      app.dispatch("hostcontextchanged", hostContextWithTool("delete_project", 2));
    });

    expect(screen.getByTestId("view").textContent).toContain("delete_project");
  });

  it("does not re-render when nothing changed", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    renders = 0;

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <CountingView />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("name").textContent).toBe("get_projects"),
    );
    const settled = renders;

    // An unrelated host event must not invalidate the invocation snapshot.
    act(() => {
      app.dispatch("hostcontextchanged", { theme: "light" });
    });

    expect(renders).toBe(settled);
  });
});
