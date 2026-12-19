import { describe, expect, it } from "vitest";

import { InvocationTracker } from "../src/invocation.js";
import { hostContextWithTool } from "./fake-app.js";

describe("InvocationTracker", () => {
  it("reports null until tool identity arrives", () => {
    const tracker = new InvocationTracker();
    expect(tracker.snapshot()).toBeNull();

    tracker.setInput({ status: "active" });
    tracker.setResult({ content: [] });

    // Data without identity is not an invocation: a global or thread
    // entrypoint has no originating tool call.
    expect(tracker.snapshot()).toBeNull();
  });

  it("assembles identity from host context and data from events", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("get_projects", 42));
    tracker.setInput({ status: "active" });
    tracker.setResult({ content: [], structuredContent: { projects: [] } });

    const invocation = tracker.snapshot();
    expect(invocation).not.toBeNull();
    expect(invocation?.toolName).toBe("get_projects");
    expect(invocation?.tool.name).toBe("get_projects");
    expect(invocation?.requestId).toBe(42);
    expect(invocation?.input).toEqual({ status: "active" });
    expect(invocation?.result?.structuredContent).toEqual({ projects: [] });
    expect(invocation?.cancelled).toBeNull();
  });

  it("ignores a host context with no toolInfo", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("get_projects"));
    tracker.setHostContext({ theme: "dark" });

    expect(tracker.snapshot()?.toolName).toBe("get_projects");
  });

  it("lets complete input supersede partial input", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("search"));

    tracker.setPartialInput({ query: "ap" });
    expect(tracker.snapshot()?.partialInput).toEqual({ query: "ap" });
    expect(tracker.snapshot()?.input).toBeUndefined();

    tracker.setInput({ query: "apollo" });
    expect(tracker.snapshot()?.input).toEqual({ query: "apollo" });
    expect(tracker.snapshot()?.partialInput).toBeUndefined();
  });

  it("ignores a partial that arrives after complete input", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("search"));
    tracker.setInput({ query: "apollo" });
    tracker.setPartialInput({ query: "ap" });

    expect(tracker.snapshot()?.input).toEqual({ query: "apollo" });
    expect(tracker.snapshot()?.partialInput).toBeUndefined();
  });

  it("records cancellation", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("slow_tool"));
    tracker.setCancelled({ reason: "user action" });

    expect(tracker.snapshot()?.cancelled).toEqual({ reason: "user action" });
  });

  it("returns a stable reference until something changes", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("get_projects"));

    const first = tracker.snapshot();
    expect(tracker.snapshot()).toBe(first);

    tracker.setResult({ content: [] });
    expect(tracker.snapshot()).not.toBe(first);
  });

  it("clears on reset", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("get_projects"));
    tracker.setResult({ content: [] });
    tracker.reset();

    expect(tracker.snapshot()).toBeNull();
  });
});
