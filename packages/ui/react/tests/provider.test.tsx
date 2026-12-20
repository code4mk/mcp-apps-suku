import { render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";

import type { SukuRuntime } from "@code4mk-dev/mcp-suku-core";

import { SukuProvider } from "../src/SukuProvider.js";
import { useSuku } from "../src/hooks/useSuku.js";
import { FakeApp, hostContextWithTool, runtimeFor } from "./harness.js";

function Status() {
  const { status, error } = useSuku();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="error">{error?.code ?? ""}</span>
    </div>
  );
}

describe("SukuProvider", () => {
  it("initializes an owned runtime and reaches ready", async () => {
    const app = new FakeApp();
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <Status />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("ready"),
    );
    expect(app.connectCalls).toBe(1);
  });

  it("disposes an owned runtime on unmount", async () => {
    const app = new FakeApp();
    const { unmount } = render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <Status />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("ready"),
    );
    unmount();
    await waitFor(() => expect(app.closeCalls).toBe(1));
  });

  /**
   * Strict Mode runs mount → cleanup → mount. A runtime is single-use, so
   * the second mount must build a fresh one rather than revive the first.
   */
  it("survives Strict Mode by rebuilding an owned runtime", async () => {
    const apps: FakeApp[] = [];
    render(
      <StrictMode>
        <SukuProvider
          createRuntime={() => {
            const app = new FakeApp();
            apps.push(app);
            return runtimeFor(app);
          }}
        >
          <Status />
        </SukuProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("ready"),
    );

    // Two runtimes were built; the first is disposed, the last is live.
    expect(apps.length).toBeGreaterThanOrEqual(2);
    expect(apps.at(-1)?.connectCalls).toBe(1);
    expect(apps.at(-1)?.closeCalls).toBe(0);

    // Disposal is async and waits for the first runtime's in-flight
    // handshake, so the close lands a tick later.
    await waitFor(() => expect(apps[0]?.closeCalls).toBe(1));
  });

  it("does not dispose a borrowed runtime", async () => {
    const app = new FakeApp();
    const runtime = runtimeFor(app);
    const { unmount } = render(
      <SukuProvider runtime={runtime}>
        <Status />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("ready"),
    );
    unmount();

    // The caller owns it, so it stays usable after unmount.
    expect(app.closeCalls).toBe(0);
    expect(runtime.status).toBe("ready");
  });

  it("does not re-initialize an already connected borrowed runtime", async () => {
    const app = new FakeApp();
    const runtime = runtimeFor(app);
    await runtime.initialize();

    render(
      <StrictMode>
        <SukuProvider runtime={runtime}>
          <Status />
        </SukuProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("ready"),
    );
    // Still one connect: the provider left the ready runtime alone.
    expect(app.connectCalls).toBe(1);
    expect(screen.getByTestId("error").textContent).toBe("");
  });

  it("surfaces an initialization failure as status and error", async () => {
    const app = new FakeApp();
    app.connectError = new Error("no host");

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <Status />
      </SukuProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status").textContent).toBe("error"),
    );
    expect(screen.getByTestId("error").textContent).toBe("transport_failed");
  });

  it("renders a fallback until ready", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    render(
      <SukuProvider
        createRuntime={() => runtimeFor(app)}
        fallback={<span data-testid="loading">connecting</span>}
      >
        <span data-testid="content">ready</span>
      </SukuProvider>,
    );

    expect(screen.queryByTestId("loading")).not.toBeNull();
    await waitFor(() => expect(screen.queryByTestId("content")).not.toBeNull());
  });

  it("throws a useful message outside a provider", () => {
    expect(() => render(<Status />)).toThrowError(/must be called inside a <SukuProvider>/);
  });
});

describe("criterion 8 — each UI has its own runtime", () => {
  /**
   * Two providers, two runtimes.
   *
   * In a build each entry is its own document, so this is trivially
   * true there. It is worth asserting for the cases where it is not: a
   * test, a story, or a host rendering two Suku UIs in one page.
   * Sharing a runtime would mean one UI seeing the other's invocation
   * and tool calls.
   */
  it("gives separate providers separate runtimes", async () => {
    const seen: unknown[] = [];

    function Probe() {
      const { runtime } = useSuku();
      if (runtime && !seen.includes(runtime)) seen.push(runtime);
      return null;
    }

    const first = new FakeApp();
    const second = new FakeApp();

    render(
      <>
        <SukuProvider createRuntime={() => runtimeFor(first)}>
          <Probe />
        </SukuProvider>
        <SukuProvider createRuntime={() => runtimeFor(second)}>
          <Probe />
        </SukuProvider>
      </>,
    );

    await waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[0]).not.toBe(seen[1]);
  });

  /** A call made through one is invisible to the other. */
  it("keeps tool calls separate between them", async () => {
    const first = new FakeApp();
    const second = new FakeApp();
    const runtimes: SukuRuntime[] = [];

    function Probe() {
      const { runtime } = useSuku();
      if (runtime && !runtimes.includes(runtime)) runtimes.push(runtime);
      return null;
    }

    render(
      <>
        <SukuProvider createRuntime={() => runtimeFor(first)}>
          <Probe />
        </SukuProvider>
        <SukuProvider createRuntime={() => runtimeFor(second)}>
          <Probe />
        </SukuProvider>
      </>,
    );

    await waitFor(() => expect(runtimes).toHaveLength(2));
    await runtimes[0]!.callTool("get_projects", {});

    expect(first.toolCalls).toHaveLength(1);
    expect(second.toolCalls).toHaveLength(0);
  });
});
