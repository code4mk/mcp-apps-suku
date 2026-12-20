import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

import type { Analytics, Customer, Project, Ticket } from "./data.js";

/**
 * Declaring the project's tools makes fixtures and `callTool` type-safe.
 *
 * A fixture whose shape drifts from the declared result is a compile
 * error here, rather than a surprise the first time the UI runs against
 * the real server.
 */
declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_projects: {
      input: { status?: "active" | "paused" | "done" };
      result: { projects: Project[] };
    };
    get_analytics: {
      input: Record<string, never>;
      result: Analytics;
    };
    get_tickets: {
      input: { projectId?: string };
      result: { tickets: Ticket[] };
    };
    get_customers: {
      input: Record<string, never>;
      result: { customers: Customer[] };
    };
  }
}

/**
 * Proves the declarations above actually took effect.
 *
 * A misspelled key — `output` instead of `result`, as this file once
 * had — is not an error on its own: the entry simply fails to match and
 * every result silently becomes `unknown`. This line fails to compile
 * if that happens again.
 */
type _ToolsAreTyped = AssertToolsTyped<
  "get_projects" | "get_analytics" | "get_tickets" | "get_customers"
>;
const _toolsAreTyped: _ToolsAreTyped = true;
void _toolsAreTyped;

export {};
