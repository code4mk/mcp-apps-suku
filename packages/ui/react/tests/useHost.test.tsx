import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SukuProvider } from "../src/SukuProvider.js";
import {
  useHasHostCapability,
  useHostCapabilities,
  useHostContext,
} from "../src/hooks/useHost.js";
import { FakeApp, runtimeFor } from "./harness.js";

function HostView() {
  const context = useHostContext();
  const capabilities = useHostCapabilities();
  const canSaveViewState = useHasHostCapability("viewState");
  return (
    <div>
      <span data-testid="theme">{String(context?.theme ?? "none")}</span>
      <span data-testid="locale">{String(context?.locale ?? "none")}</span>
      <span data-testid="caps">{JSON.stringify(capabilities ?? null)}</span>
      <span data-testid="viewState">{String(canSaveViewState)}</span>
    </div>
  );
}

describe("host hooks", () => {
  it("reads context and capabilities after connecting", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark", locale: "en-US" } });
    app.hostCapabilities = { viewState: { maxBytes: 4096 } };

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <HostView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("theme").textContent).toBe("dark"));
    expect(screen.getByTestId("caps").textContent).toBe('{"viewState":{"maxBytes":4096}}');
    expect(screen.getByTestId("viewState").textContent).toBe("true");
  });

  /** The host sends only changed fields; a component must still see the whole. */
  it("reports a merged context, not the partial update", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark", locale: "en-US" } });
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <HostView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("theme").textContent).toBe("dark"));

    act(() => {
      app.dispatch("hostcontextchanged", { theme: "light" });
    });

    expect(screen.getByTestId("theme").textContent).toBe("light");
    expect(screen.getByTestId("locale").textContent).toBe("en-US");
  });

  it("reports a missing capability as absent rather than throwing", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark" } });
    app.hostCapabilities = {};

    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <HostView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("theme").textContent).toBe("dark"));
    expect(screen.getByTestId("viewState").textContent).toBe("false");
  });

  it("tolerates a host that sends no context at all", async () => {
    const app = new FakeApp();
    render(
      <SukuProvider createRuntime={() => runtimeFor(app)}>
        <HostView />
      </SukuProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("caps").textContent).toBe("null"));
    expect(screen.getByTestId("theme").textContent).toBe("none");
    expect(screen.getByTestId("viewState").textContent).toBe("false");
  });
});
