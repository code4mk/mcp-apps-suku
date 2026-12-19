import { describe, expect, it } from "vitest";

import { BridgeTransport } from "../src/bridge.js";
import { createSukuRuntime } from "../src/runtime.js";
import type { SukuToolInput, SukuToolName, SukuToolOutput } from "../src/types.js";
import { FakeApp } from "./fake-app.js";

/**
 * Declaration merging, exactly as a consumer project would write it.
 * This is the mechanism the spec's "fixtures are typed" claim rests on,
 * so it is verified at compile time rather than asserted in prose.
 */
declare module "../src/types.js" {
  interface SukuToolMap {
    get_projects: {
      input: { status?: "active" | "archived" };
      result: { projects: Array<{ id: string }> };
    };
    create_ticket: {
      input: { title: string };
      result: { id: string };
    };
  }
}

type Expect<T extends true> = T;
type Equals<A, B> =
  (<G>() => G extends A ? 1 : 2) extends <G>() => G extends B ? 1 : 2 ? true : false;

// A declared map narrows the tool name to its keys.
export type _Name = Expect<Equals<SukuToolName, "get_projects" | "create_ticket">>;

// Input and result resolve per tool.
export type _Input = Expect<
  Equals<SukuToolInput<"get_projects">, { status?: "active" | "archived" }>
>;
export type _Output = Expect<
  Equals<SukuToolOutput<"create_ticket">, { id: string }>
>;

describe("SukuToolMap", () => {
  it("accepts a declared tool with matching arguments", async () => {
    const app = new FakeApp();
    const runtime = createSukuRuntime({ transport: new BridgeTransport({ app }) });
    await runtime.initialize();

    await runtime.callTool("get_projects", { status: "active" });
    await runtime.callTool("create_ticket", { title: "Bug" });

    expect(app.toolCalls.map((c) => c.name)).toEqual([
      "get_projects",
      "create_ticket",
    ]);
  });

  it("rejects an undeclared tool and a wrong argument type", async () => {
    const app = new FakeApp();
    const runtime = createSukuRuntime({ transport: new BridgeTransport({ app }) });
    await runtime.initialize();

    // @ts-expect-error "get_tickets" is not in the declared tool map.
    await runtime.callTool("get_tickets", {});

    // @ts-expect-error status must be "active" | "archived".
    await runtime.callTool("get_projects", { status: "deleted" });

    // @ts-expect-error title is required.
    await runtime.callTool("create_ticket", {});

    expect(app.toolCalls).toHaveLength(3);
  });
});
