import { describe, expect, it, vi } from "vitest";

import { BridgeTransport } from "../src/bridge.js";
import { SukuError } from "../src/errors.js";
import { FakeApp, hostContextWithTool } from "./fake-app.js";

describe("BridgeTransport", () => {
  it("registers tool listeners before connect is ever called", () => {
    const app = new FakeApp();
    new BridgeTransport({ app });

    // The SDK treats these as one-shot events and warns when they are
    // registered after the handshake. They must exist from construction.
    expect(app.listenerCount("toolinput")).toBe(1);
    expect(app.listenerCount("toolinputpartial")).toBe(1);
    expect(app.listenerCount("toolresult")).toBe(1);
    expect(app.listenerCount("toolcancelled")).toBe(1);
    expect(app.listenerCount("hostcontextchanged")).toBe(1);
    expect(app.connectCalls).toBe(0);
  });

  /**
   * The regression guard for the whole design. The SDK does not replay
   * notifications, so a result delivered during connect is only visible
   * later because the transport buffered it.
   */
  it("captures a result dispatched during connect", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    const transport = new BridgeTransport({ app });

    app.onConnected = () => {
      app.dispatch("toolinput", { arguments: { status: "active" } });
      app.dispatch("toolresult", {
        content: [],
        structuredContent: { projects: [{ id: "p1" }] },
      });
    };

    await transport.connect();

    // Read synchronously, well after the events fired.
    const invocation = transport.getInvocation();
    expect(invocation?.toolName).toBe("get_projects");
    expect(invocation?.input).toEqual({ status: "active" });
    expect(invocation?.result?.structuredContent).toEqual({
      projects: [{ id: "p1" }],
    });
  });

  it("returns null when the host supplies no toolInfo", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark" } });
    const transport = new BridgeTransport({ app });
    await transport.connect();

    expect(transport.getInvocation()).toBeNull();
  });

  it("emits invocationchange as data arrives", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    const transport = new BridgeTransport({ app });
    const seen = vi.fn();
    transport.on("invocationchange", seen);

    await transport.connect();
    app.dispatch("toolresult", { content: [] });

    expect(seen).toHaveBeenCalled();
    expect(seen.mock.calls.at(-1)?.[0]?.result).toEqual({ content: [] });
  });

  it("emits the merged host context, not the partial notification", async () => {
    const app = new FakeApp({ hostContext: { theme: "dark", locale: "en-US" } });
    const transport = new BridgeTransport({ app });
    const seen = vi.fn();
    transport.on("hostcontextchange", seen);

    await transport.connect();
    app.dispatch("hostcontextchanged", { theme: "light" });

    expect(seen).toHaveBeenCalledWith({ theme: "light", locale: "en-US" });
  });

  it("picks up tool identity delivered after connect", async () => {
    const app = new FakeApp();
    const transport = new BridgeTransport({ app });
    await transport.connect();
    expect(transport.getInvocation()).toBeNull();

    app.dispatch("hostcontextchanged", hostContextWithTool("update_project"));
    expect(transport.getInvocation()?.toolName).toBe("update_project");
  });

  it("forwards tool cancellation", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("slow_tool") });
    const transport = new BridgeTransport({ app });
    const seen = vi.fn();
    transport.on("toolcancelled", seen);

    await transport.connect();
    app.dispatch("toolcancelled", { reason: "user action" });

    expect(seen).toHaveBeenCalledWith({ reason: "user action" });
    expect(transport.getInvocation()?.cancelled).toEqual({ reason: "user action" });
  });

  it("calls a tool through the SDK", async () => {
    const app = new FakeApp();
    app.toolResult = { content: [{ type: "text", text: "ok" }] };
    const transport = new BridgeTransport({ app });
    await transport.connect();

    const result = await transport.callTool("get_projects", { status: "active" });

    expect(app.toolCalls).toEqual([
      { name: "get_projects", args: { status: "active" } },
    ]);
    expect(result.content).toEqual([{ type: "text", text: "ok" }]);
  });

  it("rejects a tool call before connecting", async () => {
    const transport = new BridgeTransport({ app: new FakeApp() });
    await expect(transport.callTool("get_projects", {})).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && e.code === "not_ready",
    );
  });

  it("wraps a tool failure as SukuError and keeps the cause", async () => {
    const app = new FakeApp();
    const cause = new Error("upstream exploded");
    app.toolError = cause;
    const transport = new BridgeTransport({ app });
    await transport.connect();

    await expect(transport.callTool("get_projects", {})).rejects.toSatisfy(
      (e: unknown) =>
        SukuError.is(e) && e.code === "tool_call_failed" && e.cause === cause,
    );
  });

  it("reports an aborted call as cancelled, not failed", async () => {
    const app = new FakeApp();
    const transport = new BridgeTransport({ app });
    await transport.connect();

    const controller = new AbortController();
    controller.abort();

    await expect(
      transport.callTool("get_projects", {}, { signal: controller.signal }),
    ).rejects.toSatisfy((e: unknown) => SukuError.is(e) && e.code === "cancelled");
  });

  it("wraps a connect failure", async () => {
    const app = new FakeApp();
    app.connectError = new Error("no host");
    const transport = new BridgeTransport({ app });

    await expect(transport.connect()).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && e.code === "transport_failed",
    );
  });

  it("detaches every listener on close", async () => {
    const app = new FakeApp();
    const transport = new BridgeTransport({ app });
    await transport.connect();
    await transport.close();

    expect(app.listenerCount("toolresult")).toBe(0);
    expect(app.listenerCount("hostcontextchanged")).toBe(0);
    expect(app.closeCalls).toBe(1);
  });

  it("is safe to close twice", async () => {
    const app = new FakeApp();
    const transport = new BridgeTransport({ app });
    await transport.connect();
    await transport.close();
    await transport.close();

    expect(app.closeCalls).toBe(1);
  });

  /**
   * React Strict Mode unmounts before connect() settles. Closing without
   * waiting would leave the App connected with nothing left to close it.
   */
  it("closes an App whose connect was still in flight", async () => {
    const app = new FakeApp();
    let release = (): void => {};
    const transport = new BridgeTransport({
      app,
      connect: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    });

    const connecting = transport.connect();
    const closing = transport.close();
    release();
    await Promise.all([connecting, closing]);

    expect(app.closeCalls).toBe(1);
  });

  it("does not leave a failed in-flight connect hanging close", async () => {
    const app = new FakeApp();
    let fail = (): void => {};
    const transport = new BridgeTransport({
      app,
      connect: () =>
        new Promise<void>((_resolve, reject) => {
          fail = () => reject(new Error("no host"));
        }),
    });

    const connecting = transport.connect().catch(() => undefined);
    const closing = transport.close();
    fail();
    await Promise.all([connecting, closing]);

    // Never connected, so there is nothing to close.
    expect(app.closeCalls).toBe(0);
  });

  it("connects only once", async () => {
    const app = new FakeApp();
    const transport = new BridgeTransport({ app });
    await transport.connect();
    await transport.connect();

    expect(app.connectCalls).toBe(1);
  });
});
