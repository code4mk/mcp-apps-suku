import type { Incident, Metric, RevenueRow, TeamMember } from "@/types.js";

/**
 * Invented data.
 *
 * **Fixtures are committed source.** No real names, accounts, revenue
 * figures or incident records. See `docs/security-review.md`.
 *
 * There is more of it here than a demo strictly needs, and that is the
 * point. Three rows lay out convincingly whatever you do to them. Real
 * panels wrap, overflow, run out of room for a label, and have to decide
 * what to drop — and fixtures that stop at three rows hide every one of
 * those decisions until someone else's data finds them.
 *
 * The series are shaped, not random: the error-rate and latency spikes in
 * the 24h window line up with the open `ingest` incident below. A demo
 * where the chart and the table disagree teaches the reader to distrust
 * both.
 */
export const METRICS: Record<string, Metric[]> = {
  "24h": [
    {
      label: "Requests",
      value: 184_920,
      unit: "count",
      delta: 3.4,
      riseIsGood: true,
      series: [12_400, 11_980, 9_640, 8_210, 7_890, 9_120, 13_460, 16_980, 18_240, 17_110, 16_420, 15_880],
    },
    {
      label: "Error rate",
      value: 0.42,
      unit: "percent",
      delta: 18.6,
      riseIsGood: false,
      series: [0.21, 0.19, 0.22, 0.2, 0.24, 0.31, 0.88, 1.24, 0.64, 0.38, 0.3, 0.27],
    },
    {
      label: "p95 latency",
      value: 213,
      unit: "ms",
      delta: 9.2,
      riseIsGood: false,
      series: [186, 181, 178, 184, 190, 212, 356, 428, 290, 232, 218, 207],
    },
    {
      label: "Revenue",
      value: 4_180,
      unit: "currency",
      delta: 1.1,
      riseIsGood: true,
      series: [280, 240, 190, 160, 210, 320, 420, 510, 480, 440, 470, 460],
    },
  ],
  "7d": [
    {
      label: "Requests",
      value: 1_284_400,
      unit: "count",
      delta: 6.1,
      riseIsGood: true,
      series: [168_200, 172_400, 181_900, 176_300, 192_800, 198_400, 194_400],
    },
    {
      label: "Error rate",
      value: 0.38,
      unit: "percent",
      delta: -12.4,
      riseIsGood: false,
      series: [0.52, 0.49, 0.44, 0.47, 0.41, 0.36, 0.38],
    },
    {
      label: "p95 latency",
      value: 207,
      unit: "ms",
      delta: -4.2,
      riseIsGood: false,
      series: [228, 224, 219, 226, 212, 204, 207],
    },
    {
      label: "Revenue",
      value: 29_640,
      unit: "currency",
      delta: 4.7,
      riseIsGood: true,
      series: [3_820, 4_010, 4_240, 4_180, 4_460, 4_520, 4_410],
    },
  ],
  "30d": [
    {
      label: "Requests",
      value: 5_401_280,
      unit: "count",
      delta: 11.3,
      riseIsGood: true,
      series: [1_104_000, 1_168_000, 1_241_000, 1_284_000],
    },
    {
      label: "Error rate",
      value: 0.51,
      unit: "percent",
      delta: 7.9,
      riseIsGood: false,
      series: [0.43, 0.47, 0.44, 0.51],
    },
    {
      label: "p95 latency",
      value: 221,
      unit: "ms",
      delta: 2.8,
      riseIsGood: false,
      series: [214, 209, 218, 221],
    },
    {
      label: "Revenue",
      value: 126_900,
      unit: "currency",
      delta: 8.2,
      riseIsGood: true,
      series: [28_400, 30_200, 32_700, 35_600],
    },
  ],
};

export const INCIDENTS: Incident[] = [
  { id: "INC-2291", title: "Ingest queue backing up", service: "ingest", severity: "high", status: "open", openedAt: "09:12", minutesToMitigate: null, owner: "Ren Okafor", affectedAccounts: 412 },
  { id: "INC-2290", title: "Card charges retrying twice", service: "billing", severity: "medium", status: "mitigated", openedAt: "07:48", minutesToMitigate: 34, owner: "Kai Lindgren", affectedAccounts: 86 },
  { id: "INC-2289", title: "Webhook deliveries delayed", service: "notifications", severity: "medium", status: "open", openedAt: "06:30", minutesToMitigate: null, owner: "Wren Castellan", affectedAccounts: 1_240 },
  { id: "INC-2288", title: "Stale results for rare terms", service: "search", severity: "low", status: "closed", openedAt: "Yesterday 22:04", minutesToMitigate: 112, owner: "Ira Halvorsen", affectedAccounts: 17 },
  { id: "INC-2287", title: "Export job timed out", service: "reports", severity: "low", status: "closed", openedAt: "Yesterday 18:51", minutesToMitigate: 26, owner: "Sol Marchetti", affectedAccounts: 4 },
  { id: "INC-2286", title: "Region failover flapped", service: "edge", severity: "high", status: "mitigated", openedAt: "Yesterday 14:12", minutesToMitigate: 71, owner: "Ren Okafor", affectedAccounts: 3_180 },
  { id: "INC-2285", title: "Duplicate invoice emails", service: "billing", severity: "medium", status: "closed", openedAt: "Yesterday 11:38", minutesToMitigate: 48, owner: "Kai Lindgren", affectedAccounts: 203 },
  { id: "INC-2284", title: "Autocomplete returned empty", service: "search", severity: "low", status: "closed", openedAt: "Mon 16:20", minutesToMitigate: 19, owner: "Ira Halvorsen", affectedAccounts: 61 },
  { id: "INC-2283", title: "Ingest lag after deploy", service: "ingest", severity: "medium", status: "closed", openedAt: "Mon 09:05", minutesToMitigate: 55, owner: "Noor Abadi", affectedAccounts: 329 },
  { id: "INC-2282", title: "Push tokens rejected", service: "notifications", severity: "high", status: "closed", openedAt: "Sun 20:44", minutesToMitigate: 96, owner: "Wren Castellan", affectedAccounts: 2_015 },
  { id: "INC-2281", title: "Dashboard charts blank", service: "reports", severity: "medium", status: "closed", openedAt: "Sun 13:02", minutesToMitigate: 41, owner: "Sol Marchetti", affectedAccounts: 148 },
  { id: "INC-2280", title: "Rate limiter too aggressive", service: "edge", severity: "medium", status: "closed", openedAt: "Sat 08:17", minutesToMitigate: 63, owner: "Tam Ekwueme", affectedAccounts: 540 },
  { id: "INC-2279", title: "Seat counts off by one", service: "billing", severity: "low", status: "closed", openedAt: "Fri 15:49", minutesToMitigate: 22, owner: "Kai Lindgren", affectedAccounts: 12 },
  { id: "INC-2278", title: "Index rebuild stalled", service: "search", severity: "high", status: "closed", openedAt: "Fri 02:31", minutesToMitigate: 134, owner: "Ira Halvorsen", affectedAccounts: 1_902 },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

const FREE = [2_410, 2_680, 2_905, 3_040, 3_260, 3_418, 3_602, 3_744, 3_980, 4_155, 4_320, 4_512];
const TEAM_AMOUNT = [18_400, 19_900, 21_300, 22_100, 23_650, 24_480, 25_900, 26_740, 28_100, 29_380, 30_640, 32_050];
const ENTERPRISE_AMOUNT = [92_000, 96_500, 104_000, 108_000, 112_500, 118_000, 121_000, 126_500, 131_000, 136_000, 142_500, 148_000];
const TEAM_CHURN = [11, 9, 14, 12, 8, 13, 10, 7, 12, 9, 11, 8];
const ENTERPRISE_CHURN = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
const FREE_CHURN = [184, 206, 221, 198, 240, 231, 252, 244, 268, 281, 273, 296];

/** Twelve months across three plans: 36 rows, which is enough to overflow. */
export const REVENUE: RevenueRow[] = MONTHS.flatMap((month, i) => [
  { month, plan: "free" as const, amount: 0, accounts: FREE[i]!, churned: FREE_CHURN[i]! },
  { month, plan: "team" as const, amount: TEAM_AMOUNT[i]!, accounts: Math.round(TEAM_AMOUNT[i]! / 100), churned: TEAM_CHURN[i]! },
  { month, plan: "enterprise" as const, amount: ENTERPRISE_AMOUNT[i]!, accounts: 11 + i, churned: ENTERPRISE_CHURN[i]! },
]);

export const TEAM: TeamMember[] = [
  { id: "u-1", name: "Ren Okafor", role: "Platform", onCall: true, incidents: 12, region: "EU-West", load: 0.82 },
  { id: "u-2", name: "Kai Lindgren", role: "Billing", onCall: false, incidents: 7, region: "EU-North", load: 0.54 },
  { id: "u-3", name: "Wren Castellan", role: "Notifications", onCall: true, incidents: 9, region: "US-East", load: 0.71 },
  { id: "u-4", name: "Ira Halvorsen", role: "Search", onCall: false, incidents: 11, region: "EU-North", load: 0.63 },
  { id: "u-5", name: "Sol Marchetti", role: "Reports", onCall: false, incidents: 5, region: "EU-South", load: 0.38 },
  { id: "u-6", name: "Noor Abadi", role: "Platform", onCall: false, incidents: 8, region: "ME-Central", load: 0.59 },
  { id: "u-7", name: "Tam Ekwueme", role: "Edge", onCall: true, incidents: 6, region: "AF-West", load: 0.47 },
  { id: "u-8", name: "Juno Bergstrom", role: "Billing", onCall: false, incidents: 3, region: "EU-North", load: 0.29 },
  { id: "u-9", name: "Mira Vanterpool", role: "Search", onCall: false, incidents: 4, region: "US-West", load: 0.41 },
  { id: "u-10", name: "Oren Dacosta", role: "Edge", onCall: false, incidents: 2, region: "SA-East", load: 0.22 },
];

export function revenueFor(plan?: string): {
  rows: RevenueRow[];
  total: number;
  accounts: number;
} {
  const rows = plan ? REVENUE.filter((row) => row.plan === plan) : REVENUE;
  return {
    rows,
    total: rows.reduce((sum, row) => sum + row.amount, 0),
    accounts: rows.reduce((sum, row) => sum + row.accounts, 0),
  };
}

export function overviewFor(window: string): {
  metrics: Metric[];
  incidents: Incident[];
  window: string;
  generatedAt: string;
} {
  return {
    metrics: METRICS[window] ?? METRICS["7d"]!,
    incidents: INCIDENTS,
    window,
    // Fixed, not `new Date()`: a fixture that changes every render makes
    // a failing snapshot impossible to read.
    generatedAt: "09:41",
  };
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
