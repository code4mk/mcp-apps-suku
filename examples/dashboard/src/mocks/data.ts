import type { Incident, Metric, RevenueRow, TeamMember } from "../types.js";

/**
 * Invented data.
 *
 * **Fixtures are committed source.** No real names, accounts, revenue
 * figures or incident records. See `docs/security-review.md`.
 */
export const METRICS: Record<string, Metric[]> = {
  "24h": [
    { label: "Requests", value: 184_920, unit: "count", delta: 3.4 },
    { label: "Error rate", value: 0.42, unit: "percent", delta: -0.8 },
    { label: "p95 latency", value: 213, unit: "count", delta: 1.2 },
    { label: "Revenue", value: 4_180, unit: "currency", delta: 0 },
  ],
  "7d": [
    { label: "Requests", value: 1_284_400, unit: "count", delta: 6.1 },
    { label: "Error rate", value: 0.38, unit: "percent", delta: -2.2 },
    { label: "p95 latency", value: 207, unit: "count", delta: -1.9 },
    { label: "Revenue", value: 29_640, unit: "currency", delta: 4.7 },
  ],
  "30d": [
    { label: "Requests", value: 5_401_280, unit: "count", delta: 11.3 },
    { label: "Error rate", value: 0.51, unit: "percent", delta: 0.9 },
    { label: "p95 latency", value: 221, unit: "count", delta: 2.8 },
    { label: "Revenue", value: 126_900, unit: "currency", delta: 8.2 },
  ],
};

export const INCIDENTS: Incident[] = [
  { id: "i-1", service: "ingest", severity: "high", status: "open", openedAt: "09:12", owner: "ren" },
  { id: "i-2", service: "billing", severity: "medium", status: "mitigated", openedAt: "07:48", owner: "kai" },
  { id: "i-3", service: "search", severity: "low", status: "closed", openedAt: "Yesterday", owner: "ren" },
  { id: "i-4", service: "notifications", severity: "medium", status: "open", openedAt: "Yesterday", owner: "wren" },
  { id: "i-5", service: "ingest", severity: "low", status: "closed", openedAt: "Mon", owner: "ira" },
];

export const REVENUE: RevenueRow[] = [
  { month: "January", plan: "free", amount: 0, accounts: 2_410 },
  { month: "January", plan: "team", amount: 18_400, accounts: 184 },
  { month: "January", plan: "enterprise", amount: 92_000, accounts: 11 },
  { month: "February", plan: "free", amount: 0, accounts: 2_680 },
  { month: "February", plan: "team", amount: 19_900, accounts: 199 },
  { month: "February", plan: "enterprise", amount: 96_500, accounts: 12 },
  { month: "March", plan: "free", amount: 0, accounts: 2_905 },
  { month: "March", plan: "team", amount: 21_300, accounts: 213 },
  { month: "March", plan: "enterprise", amount: 104_000, accounts: 13 },
];

export const TEAM: TeamMember[] = [
  { id: "u-1", name: "Ren Okafor", role: "Platform", onCall: true, incidents: 12 },
  { id: "u-2", name: "Kai Lindgren", role: "Billing", onCall: false, incidents: 7 },
  { id: "u-3", name: "Wren Castellan", role: "Notifications", onCall: true, incidents: 9 },
  { id: "u-4", name: "Ira Halvorsen", role: "Search", onCall: false, incidents: 3 },
  { id: "u-5", name: "Sol Marchetti", role: "Platform", onCall: false, incidents: 5 },
];

export function revenueFor(plan?: string): { rows: RevenueRow[]; total: number } {
  const rows = plan ? REVENUE.filter((row) => row.plan === plan) : REVENUE;
  return { rows, total: rows.reduce((sum, row) => sum + row.amount, 0) };
}

export function overviewFor(window: string): {
  metrics: Metric[];
  incidents: Incident[];
  window: string;
} {
  return { metrics: METRICS[window] ?? METRICS["7d"]!, incidents: INCIDENTS, window };
}

/** Text fallbacks. A tool returning only structured content is invisible. */
export function describeOverview(window: string): string {
  const { metrics, incidents } = overviewFor(window);
  const open = incidents.filter((incident) => incident.status === "open").length;
  const summary = metrics.map((metric) => `${metric.label} ${metric.value}`).join(", ");
  return `Last ${window}: ${summary}. ${open} open incident${open === 1 ? "" : "s"}.`;
}

export function describeRevenue(plan?: string): string {
  const { rows, total } = revenueFor(plan);
  return `${rows.length} rows${plan ? ` for the ${plan} plan` : ""}, totalling ${total}.`;
}

export function describeTeam(): string {
  const onCall = TEAM.filter((member) => member.onCall).map((member) => member.name);
  return `${TEAM.length} people. On call: ${onCall.join(", ") || "nobody"}.`;
}
