import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export interface Metric {
  readonly label: string;
  readonly value: number;
  readonly unit: "count" | "currency" | "percent";
  readonly delta: number;
}

export interface Incident {
  readonly id: string;
  readonly service: string;
  readonly severity: "low" | "medium" | "high";
  readonly status: "open" | "mitigated" | "closed";
  readonly openedAt: string;
  readonly owner: string;
}

export interface RevenueRow {
  readonly month: string;
  readonly plan: "free" | "team" | "enterprise";
  readonly amount: number;
  readonly accounts: number;
}

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly onCall: boolean;
  readonly incidents: number;
}

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_overview: {
      input: { window?: "24h" | "7d" | "30d" };
      result: { metrics: Metric[]; incidents: Incident[]; window: string };
    };
    get_revenue: {
      input: { plan?: "free" | "team" | "enterprise" };
      result: { rows: RevenueRow[]; total: number };
    };
    get_team: {
      input: Record<string, never>;
      result: { members: TeamMember[] };
    };
  }
}

type _ToolsAreTyped = AssertToolsTyped<"get_overview" | "get_revenue" | "get_team">;
const _toolsAreTyped: _ToolsAreTyped = true;
void _toolsAreTyped;

export {};
