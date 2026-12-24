import { describe, expect, it } from "vitest";

import { InvocationTracker } from "../src/invocation.js";
import { hostContextWithTool } from "./fake-app.js";

describe("InvocationTracker", () => {
  it("reports null until the host mentions a call", () => {
    const tracker = new InvocationTracker();
    expect(tracker.snapshot()).toBeNull();

    // A host context with no toolInfo is not evidence of a call: a global
    // or thread entrypoint opens a view without one, and receives none of
    // the tool notifications either.
    tracker.setHostContext({ theme: "dark" });
    expect(tracker.snapshot()).toBeNull();
  });

  it("reports an invocation when the host sends data but no identity", () => {
    const tracker = new InvocationTracker();
    tracker.setInput({ status: "active" });
    tracker.setResult({ content: [], structuredContent: { projects: [] } });

    // toolInfo is optional in the spec. A host that never sends it has
    // still told us a tool ran, and the result must not be withheld for
    // want of a name — that is how every view ends up empty.
    const invocation = tracker.snapshot();
    expect(invocation).not.toBeNull();
    expect(invocation?.tool).toBeUndefined();
    expect(invocation?.toolName).toBeUndefined();
    expect(invocation?.requestId).toBeUndefined();
    expect(invocation?.input).toEqual({ status: "active" });
    expect(invocation?.result?.structuredContent).toEqual({ projects: [] });
  });

  it("counts a call that took no arguments as an invocation", () => {
    const tracker = new InvocationTracker();
    tracker.setInput(undefined);

    // Indistinguishable from "never called" by the field alone, which is
    // why the tracker records that the host spoke rather than deriving it.
    expect(tracker.snapshot()).not.toBeNull();
    expect(tracker.snapshot()?.input).toBeUndefined();
  });

  it("fills in identity that arrives after the data", () => {
    const tracker = new InvocationTracker();
    tracker.setResult({ content: [] });
    expect(tracker.snapshot()?.toolName).toBeUndefined();

    tracker.setHostContext(hostContextWithTool("get_projects", 42));

    const invocation = tracker.snapshot();
    expect(invocation?.toolName).toBe("get_projects");
    expect(invocation?.requestId).toBe(42);
    expect(invocation?.result).toEqual({ content: [] });
  });

  it("assembles identity from host context and data from events", () => {
    const tracker = new InvocationTracker();
    tracker.setHostContext(hostContextWithTool("get_projects", 42));
    tracker.setInput({ status: "active" });
    tracker.setResult({ content: [], structuredContent: { projects: [] } });

    const invocation = tracker.snapshot();
    expect(invocation).not.toBeNull();
    expect(invocation?.toolName).toBe("get_projects");
    expect(invocation?.tool?.name).toBe("get_projects");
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
