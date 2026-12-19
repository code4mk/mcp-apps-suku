import { describe, expect, it, vi } from "vitest";

import { BridgeTransport } from "../src/bridge.js";
import { SukuError } from "../src/errors.js";
import { createSukuRuntime } from "../src/runtime.js";
import type { SukuTransport } from "../src/transport.js";
import type { CallToolResult, SukuRuntimeStatus } from "../src/types.js";
import { FakeApp, hostContextWithTool } from "./fake-app.js";

function bridgeRuntime(app: FakeApp) {
  return createSukuRuntime({ transport: new BridgeTransport({ app }) });
}

/** A transport with no SDK behind it, to prove the seam is real. */
function scriptedTransport(overrides: Partial<SukuTransport> = {}): SukuTransport {
  return {
    kind: "custom",
    connect: async () => {},
    getInvocation: () => null,
    callTool: async () => ({ content: [] }),
    getHostContext: () => undefined,
    getCapabilities: () => undefined,
    on: () => () => {},
    close: async () => {},
    ...overrides,
  };
}

describe("createSukuRuntime", () => {
  it("moves through the documented status sequence", async () => {
    const seen: SukuRuntimeStatus[] = [];
    const runtime = bridgeRuntime(new FakeApp());
    runtime.subscribe("statuschange", ({ status }) => seen.push(status));

    expect(runtime.status).toBe("uninitialized");
    await runtime.initialize();
    expect(runtime.status).toBe("ready");
    await runtime.dispose();

    expect(seen).toEqual([
      "initializing",
      "connecting",
      "ready",
      "disposing",
      "disposed",
    ]);
  });

  it("rejects a second initialize once ready", async () => {
    const runtime = bridgeRuntime(new FakeApp());
    await runtime.initialize();

    await expect(runtime.initialize()).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && e.code === "already_initialized",
    );
  });

  it("joins concurrent initialize calls instead of connecting twice", async () => {
    const app = new FakeApp();
    const runtime = bridgeRuntime(app);

    await Promise.all([runtime.initialize(), runtime.initialize()]);

    expect(app.connectCalls).toBe(1);
    expect(runtime.status).toBe("ready");
  });

  it("refuses to initialize after disposal", async () => {
    const runtime = bridgeRuntime(new FakeApp());
    await runtime.initialize();
    await runtime.dispose();

    await expect(runtime.initialize()).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && e.code === "disposed",
    );
  });

  it("enters error status and reports the failure", async () => {
    const app = new FakeApp();
    app.connectError = new Error("no host");
    const runtime = bridgeRuntime(app);
    const seen = vi.fn();
    runtime.subscribe("statuschange", seen);

    await expect(runtime.initialize()).rejects.toBeInstanceOf(SukuError);
    expect(runtime.status).toBe("error");
    expect(seen.mock.calls.at(-1)?.[0]).toMatchObject({
      status: "error",
      error: { code: "transport_failed" },
    });
  });

  it("allows a retry after a failed initialize", async () => {
    const app = new FakeApp();
    app.connectError = new Error("no host");
    const runtime = bridgeRuntime(app);

    await expect(runtime.initialize()).rejects.toBeInstanceOf(SukuError);

    app.connectError = undefined;
    await runtime.initialize();
    expect(runtime.status).toBe("ready");
  });

  it("rejects a tool call before it is ready", async () => {
    const runtime = bridgeRuntime(new FakeApp());

    await expect(runtime.callTool("get_projects", {})).rejects.toSatisfy(
      (e: unknown) => SukuError.is(e) && e.code === "not_ready",
    );
  });

  it("exposes a buffered invocation synchronously after initialize", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    app.onConnected = () => {
      app.dispatch("toolresult", { content: [], structuredContent: { ok: true } });
    };

    const runtime = bridgeRuntime(app);
    await runtime.initialize();

    expect(runtime.getInvocation()?.result?.structuredContent).toEqual({
      ok: true,
    });
  });

  it("publishes the buffered invocation to subscribers after initialize", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    app.onConnected = () => app.dispatch("toolresult", { content: [] });

    const runtime = bridgeRuntime(app);
    const seen = vi.fn();
    // Subscribed before initialize, as a provider would.
    runtime.subscribe("invocationchange", seen);

    await runtime.initialize();

    expect(seen).toHaveBeenCalled();
    expect(seen.mock.calls.at(-1)?.[0]?.toolName).toBe("get_projects");
  });

  it("stops forwarding events after disposal", async () => {
    const app = new FakeApp({ hostContext: hostContextWithTool("get_projects") });
    const runtime = bridgeRuntime(app);
    const seen = vi.fn();
    runtime.subscribe("hostcontextchange", seen);

    await runtime.initialize();
    await runtime.dispose();
    app.dispatch("hostcontextchanged", { theme: "light" });

    expect(seen).not.toHaveBeenCalled();
  });

  it("is safe to dispose twice", async () => {
    const app = new FakeApp();
    const runtime = bridgeRuntime(app);
    await runtime.initialize();
    await runtime.dispose();
    await runtime.dispose();

    expect(app.closeCalls).toBe(1);
  });

  it("drives an injected transport with no SDK involved", async () => {
    const callTool = vi.fn(
      async (): Promise<CallToolResult> => ({
        content: [{ type: "text" as const, text: "x" }],
      }),
    );
    const runtime = createSukuRuntime({
      transport: scriptedTransport({ kind: "custom", callTool }),
    });

    await runtime.initialize();
    const result = await runtime.callTool("get_projects", { status: "active" });

    expect(callTool).toHaveBeenCalledWith(
      "get_projects",
      { status: "active" },
      undefined,
    );
    expect(result.content).toEqual([{ type: "text", text: "x" }]);
  });

  it("unsubscribes cleanly", async () => {
    const runtime = bridgeRuntime(new FakeApp());
    const seen = vi.fn();
    const off = runtime.subscribe("statuschange", seen);
    off();
    off(); // idempotent

    await runtime.initialize();
    expect(seen).not.toHaveBeenCalled();
  });
});
