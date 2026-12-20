import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export type Unit = "count" | "currency" | "percent" | "ms";

export interface Metric {
  readonly label: string;
  readonly value: number;
  readonly unit: Unit;
  /** Change against the previous window, as a percentage. */
  readonly delta: number;
  /**
   * Whether a rise is good. Error rate and latency go the other way, and
   * a dashboard that paints every rise green is lying about half of them.
   */
  readonly riseIsGood: boolean;
  /** Oldest to newest, for the sparkline. One point per bucket. */
  readonly series: readonly number[];
}

export interface Incident {
  readonly id: string;
  readonly title: string;
  readonly service: string;
  readonly severity: "low" | "medium" | "high";
  readonly status: "open" | "mitigated" | "closed";
  readonly openedAt: string;
  /** Minutes from opened to mitigated; null while still open. */
  readonly minutesToMitigate: number | null;
  readonly owner: string;
  readonly affectedAccounts: number;
}

export interface RevenueRow {
  readonly month: string;
  readonly plan: "free" | "team" | "enterprise";
  readonly amount: number;
  readonly accounts: number;
  /** Accounts that cancelled this month. */
  readonly churned: number;
}

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly onCall: boolean;
  readonly incidents: number;
  readonly region: string;
  /** Share of the review queue carried this week, 0–1. */
  readonly load: number;
}

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_overview: {
      input: { window?: "24h" | "7d" | "30d" };
      result: {
        metrics: Metric[];
        incidents: Incident[];
        window: string;
        generatedAt: string;
      };
    };
    get_revenue: {
      input: { plan?: "free" | "team" | "enterprise" };
      result: { rows: RevenueRow[]; total: number; accounts: number };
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
