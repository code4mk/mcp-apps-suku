import { afterEach, describe, expect, it, vi } from "vitest";

import { createMockRuntime, type MockRuntime } from "../src/runtime.js";
import { defineMocks } from "../src/defineMocks.js";

const mocks = defineMocks({
  invocation: { toolName: "get_projects" },
  host: {
    theme: "light",
    capabilities: {
      // A fixture can claim anything; claiming it must not perform it.
      openLinks: {},
      downloadFile: {},
      serverTools: { listChanged: true },
    },
  },
  tools: { get_projects: { structuredContent: { projects: [] } } },
});

let runtime: MockRuntime | undefined;

afterEach(async () => {
  await runtime?.dispose();
  runtime = undefined;
});

async function start(options: Partial<Parameters<typeof createMockRuntime>[0]> = {}) {
  runtime = createMockRuntime({ mocks, latency: 0, ...options });
  await runtime.initialize();
  return runtime;
}

describe("requirement 14 — mocking must not weaken a control", () => {
  /**
   * A fixture declares what the host *says* it supports. It is a value
   * the app reads, never permission to do anything: the mock performs no
   * action a real host would have to grant.
   */
  it("reports a declared capability without acting on it", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const rt = await start();

    expect(rt.getCapabilities()).toMatchObject({ openLinks: {} });
    expect(open).not.toHaveBeenCalled();

    open.mockRestore();
  });

  /**
   * Strict mode rejects a tool with no fixture. Declaring `serverTools`
   * says the host could proxy a call; it does not invent a result.
   */
  it("still rejects an unfixtured tool when capabilities claim serverTools", async () => {
    const rt = await start({ strict: true });

    await expect(rt.callTool("get_secrets", {})).rejects.toMatchObject({
      code: "tool_call_failed",
    });
  });

  it("grants nothing extra when a scenario adds capabilities", async () => {
    const rt = await start({
      mocks: defineMocks({
        ...mocks,
        scenarios: { privileged: { host: { capabilities: { sampling: {} } } } },
      }),
      scenario: "privileged",
    });

    expect(rt.getCapabilities()).toMatchObject({ sampling: {} });
    // Still no fixture, still refused.
    await expect(rt.callTool("get_secrets", {})).rejects.toBeDefined();
  });
});

describe("requirements 1 and 2 — the bridge boundary", () => {
  /**
   * The mock stands in for the host, so it must not reach for one. A
   * postMessage to the parent would be a real message to whatever is
   * actually there.
   */
  it("never posts a message to the parent window", async () => {
    const parent = vi.spyOn(window.parent, "postMessage");
    const top = vi.spyOn(window, "postMessage");

    const rt = await start();
    await rt.callTool("get_projects", {});
    rt.emitHostContext({ theme: "dark" });

    expect(parent).not.toHaveBeenCalled();
    expect(top).not.toHaveBeenCalled();

    parent.mockRestore();
    top.mockRestore();
  });

  it("makes no network request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const rt = await start();
    await rt.callTool("get_projects", {});

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("requirement 12 — fixtures are not enforcement", () => {
  /**
   * The mock answers from fixtures, so an app that treats a fixture as
   * proof of authorization is testing its own data. This records the
   * boundary: the same call against a real server is authorized there.
   */
  it("answers from fixtures without any authorization step", async () => {
    const rt = await start();
    const result = await rt.callTool("get_projects", { anyArgument: "ignored" });

    expect(result.structuredContent).toEqual({ projects: [] });
  });
});
