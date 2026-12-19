import { afterEach, describe, expect, it, vi } from "vitest";

import { mountInspector, type InspectorHandle } from "../src/inspector.js";
import { createMockRuntime, type MockRuntime } from "../src/runtime.js";
import { defineMocks } from "../src/defineMocks.js";

const mocks = defineMocks({
  invocation: { toolName: "get_projects" },
  host: { theme: "dark", locale: "en-US" },
  tools: {
    get_projects: { structuredContent: { projects: [{ id: "p1" }] } },
    get_analytics: { structuredContent: { visitors: 10 } },
  },
  scenarios: {
    empty: { tools: { get_projects: { structuredContent: { projects: [] } } } },
    slow: { tools: { "*": { latency: 10 } } },
  },
});

let open: InspectorHandle | undefined;
let runtime: MockRuntime | undefined;

afterEach(async () => {
  open?.destroy();
  open = undefined;
  await runtime?.dispose();
  runtime = undefined;
});

async function mount(): Promise<{ handle: InspectorHandle; runtime: MockRuntime; shadow: ShadowRoot }> {
  runtime = createMockRuntime({ mocks });
  await runtime.initialize();
  open = mountInspector(runtime);
  return { handle: open, runtime, shadow: open.element.shadowRoot! };
}

function text(shadow: ShadowRoot): string {
  return shadow.textContent ?? "";
}

function expand(shadow: ShadowRoot): void {
  shadow.querySelector<HTMLButtonElement>(".toggle")!.click();
}

describe("inspector", () => {
  /** It sits over the UI being designed, so it must not be in its tree. */
  it("mounts outside the application root", async () => {
    const app = document.createElement("div");
    app.id = "root";
    document.body.appendChild(app);

    const { handle } = await mount();

    expect(handle.element.parentElement).toBe(document.body);
    expect(app.contains(handle.element)).toBe(false);
    app.remove();
  });

  /** A shadow root keeps the app's CSS out, and the panel's CSS in. */
  it("renders in a shadow root", async () => {
    const { handle } = await mount();
    expect(handle.element.shadowRoot).toBeTruthy();
    expect(handle.element.shadowRoot?.querySelector("style")).toBeTruthy();
  });

  it("starts collapsed, because it covers the UI", async () => {
    const { shadow } = await mount();
    const body = shadow.querySelector<HTMLElement>(".body")!;

    expect(body.hidden).toBe(true);
    expect(shadow.querySelector(".toggle")?.getAttribute("aria-expanded")).toBe("false");
  });

  it("expands and collapses again", async () => {
    const { shadow } = await mount();
    expand(shadow);
    expect(shadow.querySelector<HTMLElement>(".body")!.hidden).toBe(false);

    expand(shadow);
    expect(shadow.querySelector<HTMLElement>(".body")!.hidden).toBe(true);
  });

  /** Taking focus would interrupt the developer typing in the UI. */
  it("does not take focus on mount", async () => {
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();

    await mount();

    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it("is not announced as a dialog", async () => {
    const { shadow } = await mount();
    const panel = shadow.querySelector(".panel")!;

    expect(panel.getAttribute("role")).toBeNull();
    expect(panel.getAttribute("aria-label")).toBe("Suku inspector");
  });

  it("shows the transport and connection status", async () => {
    const { shadow } = await mount();
    expand(shadow);
    expect(text(shadow)).toContain("mock");
    expect(text(shadow)).toContain("ready");
  });

  it("lists every scenario and switches between them", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    const select = shadow.querySelectorAll<HTMLSelectElement>("select")[0]!;
    expect([...select.options].map((o) => o.value)).toEqual(["", "empty", "slow"]);

    select.value = "empty";
    select.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(rt.scenario).toBe("empty"));
  });

  it("logs a call with its name and duration", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);
    expect(text(shadow)).toContain("No calls yet.");

    await rt.callTool("get_analytics", {});
    await vi.waitFor(() => expect(text(shadow)).toContain("get_analytics"));
    expect(text(shadow)).toMatch(/\d+ms/);
  });

  it("shows arguments and the result", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    await rt.callTool("get_analytics", { range: "7d" });
    await vi.waitFor(() => expect(text(shadow)).toContain('{"range":"7d"}'));
    expect(text(shadow)).toContain('"visitors":10');
  });

  it("shows an error instead of a result when a call fails", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    rt.failNextCall();
    await expect(rt.callTool("get_analytics", {})).rejects.toBeDefined();

    await vi.waitFor(() => expect(text(shadow)).toContain("Forced failure"));
    expect(shadow.querySelector(".call.failed")).toBeTruthy();
  });

  it("replays a logged call", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    await rt.callTool("get_analytics", { range: "7d" });
    await vi.waitFor(() => expect(shadow.querySelector(".replay")).toBeTruthy());

    shadow.querySelector<HTMLButtonElement>(".replay")!.click();
    await vi.waitFor(() => expect(rt.calls("get_analytics")).toHaveLength(2));
    expect(rt.calls("get_analytics")[1]?.args).toEqual({ range: "7d" });
  });

  it("arms a one-shot failure", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    const box = shadow.querySelector<HTMLInputElement>('.check input[type="checkbox"]')!;
    box.checked = true;
    box.dispatchEvent(new Event("change"));

    expect(rt.failureArmed).toBe(true);
    await expect(rt.callTool("get_analytics", {})).rejects.toBeDefined();
    // One shot only: the next call succeeds.
    await expect(rt.callTool("get_analytics", {})).resolves.toBeDefined();
  });

  it("edits the host context", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);
    expect(rt.getHostContext()?.theme).toBe("dark");

    const theme = shadow.querySelectorAll<HTMLSelectElement>(".field select")[0]!;
    theme.value = "light";
    theme.dispatchEvent(new Event("change"));

    expect(rt.getHostContext()?.theme).toBe("light");
  });

  it("edits the locale", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    const locale = shadow.querySelectorAll<HTMLInputElement>('.field input[type="text"]')[0]!;
    locale.value = "fr-FR";
    locale.dispatchEvent(new Event("change"));

    expect(rt.getHostContext()?.locale).toBe("fr-FR");
  });

  it("edits capabilities, and ignores half-typed JSON", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    const fields = shadow.querySelectorAll<HTMLInputElement>('.field input[type="text"]');
    const capabilities = fields[1]!;

    capabilities.value = "{ not json";
    capabilities.dispatchEvent(new Event("change"));
    expect(rt.getCapabilities()).toEqual({});

    capabilities.value = '{"viewState":{"maxBytes":4096}}';
    capabilities.dispatchEvent(new Event("change"));
    expect(rt.getCapabilities()).toEqual({ viewState: { maxBytes: 4096 } });
  });

  it("overrides latency with the slider", async () => {
    const { shadow, runtime: rt } = await mount();
    expand(shadow);

    const slider = shadow.querySelector<HTMLInputElement>('input[type="range"]')!;
    slider.value = "150";
    slider.dispatchEvent(new Event("input"));

    expect(text(shadow)).toContain("150 ms");
    const started = Date.now();
    await rt.callTool("get_analytics", {});
    expect(Date.now() - started).toBeGreaterThanOrEqual(120);
  });

  it("removes itself completely on destroy", async () => {
    const { handle, runtime: rt } = await mount();
    handle.destroy();

    expect(document.getElementById("suku-inspector")).toBeNull();
    // And stops observing, so a later call cannot touch detached DOM.
    await expect(rt.callTool("get_analytics", {})).resolves.toBeDefined();
  });
});

describe("mounting twice", () => {
  /**
   * Strict Mode runs effects twice in development, and the dev runtime
   * is created per mount. A plain append left two panels stacked, the
   * second watching a runtime the UI was no longer using.
   */
  it("replaces an existing panel instead of stacking a second", async () => {
    const first = createMockRuntime({ mocks });
    await first.initialize();
    const second = createMockRuntime({ mocks });
    await second.initialize();

    const a = mountInspector(first);
    const b = mountInspector(second);

    expect(document.querySelectorAll("#suku-inspector")).toHaveLength(1);
    expect(a.element.isConnected).toBe(false);
    expect(b.element.isConnected).toBe(true);

    b.destroy();
    await first.dispose();
    await second.dispose();
  });

  it("leaves nothing behind after the replacement is destroyed", async () => {
    const rt = createMockRuntime({ mocks });
    await rt.initialize();

    mountInspector(rt);
    mountInspector(rt).destroy();

    expect(document.querySelectorAll("#suku-inspector")).toHaveLength(0);
    await rt.dispose();
  });
});
