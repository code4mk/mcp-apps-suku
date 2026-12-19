import type { Analytics, Customer, Project, Ticket } from "./data.js";

/**
 * Declaring the project's tools makes fixtures and `callTool` type-safe.
 *
 * A fixture whose shape drifts from the declared result is a compile
 * error here, rather than a surprise the first time the UI runs against
 * the real server.
 */
declare module "@code4mk/mcp-suku-core" {
  interface SukuToolMap {
    get_projects: {
      input: { status?: "active" | "paused" | "done" };
      output: { projects: Project[] };
    };
    get_analytics: {
      input: Record<string, never>;
      output: Analytics;
    };
    get_tickets: {
      input: { projectId?: string };
      output: { tickets: Ticket[] };
    };
    get_customers: {
      input: Record<string, never>;
      output: { customers: Customer[] };
    };
  }
}

export {};
