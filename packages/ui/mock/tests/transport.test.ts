import { SukuError } from "@code4mk-dev/mcp-suku-core";
import { describe, expect, it, vi } from "vitest";

import { defineMocks } from "../src/defineMocks.js";
import { createMockRuntime } from "../src/runtime.js";
import type { SukuMocks } from "../src/types.js";

const mocks: SukuMocks = defineMocks({
  invocation: { toolName: "get_projects", input: { status: "active" } },
  host: { theme: "dark", locale: "en-US" },
  tools: {
    get_projects: { structuredContent: { projects: [{ id: "p1" }] } },
    get_analytics: { latency: 50, structuredContent: { visitors: 10 } },
    create_ticket: {
      isError: true,
      content: [{ type: "text", text: "Ticket service unavailable." }],
    },
    search_customers: (args: Record<string, unknown>) => ({
      structuredContent: { query: args["query"], page: args["page"] ?? 1 },
    }),
    slow_load: (async () => ({ structuredContent: { ok: true } })) as never,
  },
  scenarios: {
    empty: { tools: { get_projects: { structuredContent: { projects: [] } } } },
    slow: { tools: { "*": { latency: 3000 } } },
    wildcard: { tools: { "*": { latency: 20 } } },
    loading: { tools: { "*": { latency: "never" } } },
    none: { invocation: null },
    light: { host: { theme: "light", capabilities: { viewState: { maxBytes: 1 } } } },
  },
});

async function ready(options: Parameters<typeof createMockRuntime>[0] = {}) {
  const runtime = createMockRuntime({ mocks, ...options });
  await runtime.initialize();
  return runtime;
}

describe("MockTransport", () => {
  it("resolves a static fixture", async () => {
    const runtime = await ready();
    const result = await runtime.callTool("get_projects", {});
    expect(result.structuredContent).toEqual({ projects: [{ id: "p1" }] });
  });

  it("passes arguments to a dynamic fixture", async () => {
    const runtime = await ready();
    const result = await runtime.callTool("search_customers", {
      query: "apollo",
      page: 2,
    });
    expect(result.structuredContent).toEqual({ query: "apollo", page: 2 });
  });

  it("awaits an async fixture", async () => {
    const runtime = await ready();
    const result = await runtime.callTool("slow_load", {});
    expect(result.structuredContent).toEqual({ ok: true });
  });

  /** An error fixture must be indistinguishable from a real failure. */
  it("throws the real error type for an error fixture", async () => {
    const runtime = await ready();
    await expect(runtime.callTool("create_ticket", {})).rejects.toSatisfy(
      (e: unknown) =>
        SukuError.is(e) &&
        e.code === "tool_call_failed" &&
        e.message === "Ticket service unavailable.",
    );
  });

  it("rejects an unfixtured tool in strict mode", async () => {
    const runtime = await ready();
    await expect(runtime.callTool("unknown_tool", {})).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && /No fixture for tool "unknown_tool"/.test(e.message),
    );
  });

  it("warns and returns empty when not strict", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const runtime = await ready({ strict: false });

    const result = await runtime.callTool("unknown_tool", {});
    expect(result).toEqual({ content: [] });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("applies latency, including a random range", async () => {
    const runtime = await ready({ latency: [100, 200], random: () => 0.5 });
    const started = Date.now();
    await runtime.callTool("get_projects", {});
    expect(Date.now() - started).toBeGreaterThanOrEqual(140);
  });

  it("holds a call open forever with latency never", async () => {
    const runtime = await ready({ scenario: "loading" });
    const settled = vi.fn();
    void runtime.callTool("get_projects", {}).then(settled, settled);

    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(settled).not.toHaveBeenCalled();

    // Disposal must release it, or a test would hang.
    await runtime.dispose();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toHaveBeenCalled();
  });

  it("fails at the configured rate", async () => {
    const runtime = await ready({ errorRate: 1, random: () => 0 });
    await expect(runtime.callTool("get_projects", {})).rejects.toBeInstanceOf(SukuError);
  });

  it("records calls in order and filters by name", async () => {
    const runtime = await ready();
    await runtime.callTool("get_projects", { a: 1 });
    await runtime.callTool("get_analytics", { b: 2 });
    await runtime.callTool("get_projects", { a: 3 });

    expect(runtime.calls()).toHaveLength(3);
    expect(runtime.calls("get_projects").map((c) => c.args)).toEqual([
      { a: 1 },
      { a: 3 },
    ]);
  });

  it("records a failed call too", async () => {
    const runtime = await ready();
    await expect(runtime.callTool("create_ticket", {})).rejects.toBeDefined();
    expect(runtime.calls("create_ticket")).toHaveLength(1);
  });

  it("clears recorded calls on reset", async () => {
    const runtime = await ready();
    await runtime.callTool("get_projects", {});
    runtime.reset();
    expect(runtime.calls()).toHaveLength(0);
  });
});

describe("scenarios", () => {
  it("overrides a tool fixture", async () => {
    const runtime = await ready({ scenario: "empty" });
    const result = await runtime.callTool("get_projects", {});
    expect(result.structuredContent).toEqual({ projects: [] });
  });

  /** The wildcard must apply, yet not erase a tool's own data. */
  it("merges the wildcard under the tool-specific entry", async () => {
    const runtime = await ready({ scenario: "wildcard" });
    const started = Date.now();
    const result = await runtime.callTool("get_projects", {});

    // The wildcard's latency applied...
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    // ...without replacing the tool's own fixture.
    expect(result.structuredContent).toEqual({ projects: [{ id: "p1" }] });
  });

  it("lets a tool's own latency beat the wildcard", async () => {
    const runtime = await ready({ scenario: "slow" });
    const started = Date.now();
    // get_analytics declares latency: 50, which wins over the 3000 wildcard.
    await runtime.callTool("get_analytics", {});
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("switches at runtime, as the inspector does", async () => {
    const runtime = await ready();
    expect((await runtime.callTool("get_projects", {})).structuredContent).toEqual({
      projects: [{ id: "p1" }],
    });

    await runtime.setScenario("empty");
    expect(runtime.scenario).toBe("empty");
    expect((await runtime.callTool("get_projects", {})).structuredContent).toEqual({
      projects: [],
    });
  });

  it("emits a host event when the scenario changes", async () => {
    const runtime = await ready();
    const seen = vi.fn();
    runtime.subscribe("hostcontextchange", seen);

    await runtime.setScenario("light");
    expect(seen).toHaveBeenCalled();
    expect(runtime.getHostContext()?.theme).toBe("light");
  });
});

describe("mock host", () => {
  it("reports the fixture's context", async () => {
    const runtime = await ready();
    expect(runtime.getHostContext()).toMatchObject({ theme: "dark", locale: "en-US" });
  });

  /**
   * Capabilities default to none, so an app meets degradation paths
   * during development rather than on an unfamiliar host.
   */
  it("declares no capabilities by default", async () => {
    const runtime = await ready();
    expect(runtime.getCapabilities()).toEqual({});
  });

  it("takes capabilities from a scenario", async () => {
    const runtime = await ready({ scenario: "light" });
    expect(runtime.getCapabilities()).toEqual({ viewState: { maxBytes: 1 } });
  });

  it("emits a host context change as a real host would", async () => {
    const runtime = await ready();
    const seen = vi.fn();
    runtime.subscribe("hostcontextchange", seen);

    runtime.emitHostContext({ theme: "light" });

    expect(runtime.getHostContext()).toMatchObject({ theme: "light", locale: "en-US" });
    expect(seen).toHaveBeenCalled();
  });
});

describe("invocation fixtures", () => {
  it("defaults the result to the tool's own fixture", async () => {
    const runtime = await ready();
    const invocation = runtime.getInvocation();

    expect(invocation?.toolName).toBe("get_projects");
    expect(invocation?.input).toEqual({ status: "active" });
    expect(invocation?.result?.structuredContent).toEqual({
      projects: [{ id: "p1" }],
    });
  });

  it("lets the scenario's tool fixture drive the initial result", async () => {
    const runtime = await ready({ scenario: "empty" });
    expect(runtime.getInvocation()?.result?.structuredContent).toEqual({
      projects: [],
    });
  });

  it("honours an explicit invocation result", async () => {
    const runtime = createMockRuntime({
      mocks: {
        invocation: {
          toolName: "get_projects",
          result: { structuredContent: { projects: [{ id: "stale" }] } },
        },
        tools: { get_projects: { structuredContent: { projects: [] } } },
      },
    });
    await runtime.initialize();

    expect(runtime.getInvocation()?.result?.structuredContent).toEqual({
      projects: [{ id: "stale" }],
    });
  });

  it("reports null when a scenario clears the invocation", async () => {
    const runtime = await ready({ scenario: "none" });
    expect(runtime.getInvocation()).toBeNull();
  });

  /** Rendering one tool's UI with a given input is the common case. */
  it("takes an invocation override, without editing the fixtures", async () => {
    const runtime = await ready({
      invocation: { toolName: "get_analytics", input: { range: "7d" } },
    });

    expect(runtime.getInvocation()?.toolName).toBe("get_analytics");
    expect(runtime.getInvocation()?.input).toEqual({ range: "7d" });
    // The result still defaults to that tool's own fixture.
    expect(runtime.getInvocation()?.result?.structuredContent).toEqual({ visitors: 10 });
  });

  it("treats an explicit null override as the standalone path", async () => {
    const runtime = await ready({ invocation: null });
    expect(runtime.getInvocation()).toBeNull();
  });

  it("lets the override win over a scenario's invocation", async () => {
    const runtime = await ready({
      scenario: "none",
      invocation: { toolName: "get_projects" },
    });
    expect(runtime.getInvocation()?.toolName).toBe("get_projects");
  });

  it("reports null when no invocation is declared", async () => {
    const runtime = createMockRuntime({ mocks: { tools: {} } });
    await runtime.initialize();
    expect(runtime.getInvocation()).toBeNull();
  });
});
