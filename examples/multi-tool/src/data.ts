/**
 * The demo dataset.
 *
 * Both servers and the fixtures read from here, so the mocked UI and the
 * served UI show the same thing. In a real project the server reads a
 * database and the fixtures are written by hand; the parity test then
 * has something real to check.
 *
 * **Fixtures are committed source.** Every name, account and figure
 * below is invented. See `docs/security-review.md`.
 */

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly status: "active" | "paused" | "done";
  readonly owner: string;
  readonly openTickets: number;
  readonly updated: string;
  /** 0–1. How much of the planned scope has shipped. */
  readonly progress: number;
}

export interface Ticket {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly priority: "low" | "normal" | "high";
  readonly assignee: string;
  readonly age: string;
  readonly comments: number;
}

export interface Customer {
  readonly id: string;
  readonly name: string;
  readonly plan: "free" | "team" | "enterprise";
  readonly seats: number;
  readonly mrr: number;
  readonly since: string;
  readonly health: "good" | "watch" | "risk";
}

export const PROJECTS: readonly Project[] = [
  { id: "p-1", name: "Atlas", status: "active", owner: "Ren Okafor", openTickets: 6, updated: "12m ago", progress: 0.72 },
  { id: "p-2", name: "Borealis", status: "paused", owner: "Kai Lindgren", openTickets: 3, updated: "2h ago", progress: 0.35 },
  { id: "p-3", name: "Cirrus", status: "done", owner: "Ren Okafor", openTickets: 0, updated: "Yesterday", progress: 1 },
  { id: "p-4", name: "Dunlin", status: "active", owner: "Wren Castellan", openTickets: 4, updated: "40m ago", progress: 0.58 },
  { id: "p-5", name: "Ember", status: "active", owner: "Ira Halvorsen", openTickets: 5, updated: "3h ago", progress: 0.21 },
  { id: "p-6", name: "Fathom", status: "paused", owner: "Sol Marchetti", openTickets: 1, updated: "Mon", progress: 0.44 },
  { id: "p-7", name: "Gallant", status: "active", owner: "Noor Abadi", openTickets: 2, updated: "5h ago", progress: 0.88 },
  { id: "p-8", name: "Hollow", status: "done", owner: "Tam Ekwueme", openTickets: 0, updated: "Fri", progress: 1 },
];

export const TICKETS: readonly Ticket[] = [
  { id: "T-401", projectId: "p-1", title: "Search times out on large workspaces", priority: "high", assignee: "Ren Okafor", age: "2d", comments: 7 },
  { id: "T-402", projectId: "p-1", title: "Export loses column order", priority: "normal", assignee: "Noor Abadi", age: "4d", comments: 3 },
  { id: "T-403", projectId: "p-1", title: "Keyboard focus escapes the dialog", priority: "high", assignee: "Wren Castellan", age: "1d", comments: 5 },
  { id: "T-404", projectId: "p-1", title: "Empty state copy is wrong", priority: "low", assignee: "Sol Marchetti", age: "9d", comments: 1 },
  { id: "T-405", projectId: "p-1", title: "Retry button fires twice", priority: "normal", assignee: "Ren Okafor", age: "3d", comments: 2 },
  { id: "T-406", projectId: "p-1", title: "Timestamps ignore the locale", priority: "low", assignee: "Ira Halvorsen", age: "11d", comments: 0 },
  { id: "T-407", projectId: "p-2", title: "Stale avatar cache", priority: "low", assignee: "Kai Lindgren", age: "6d", comments: 2 },
  { id: "T-408", projectId: "p-2", title: "Webhook signature mismatch", priority: "high", assignee: "Kai Lindgren", age: "1d", comments: 9 },
  { id: "T-409", projectId: "p-2", title: "Pagination skips the last page", priority: "normal", assignee: "Juno Bergstrom", age: "5d", comments: 4 },
  { id: "T-410", projectId: "p-4", title: "Charts blank on first paint", priority: "high", assignee: "Wren Castellan", age: "7h", comments: 6 },
  { id: "T-411", projectId: "p-4", title: "Filter resets on refresh", priority: "normal", assignee: "Wren Castellan", age: "2d", comments: 1 },
  { id: "T-412", projectId: "p-4", title: "Tooltip clipped at the edge", priority: "low", assignee: "Mira Vanterpool", age: "8d", comments: 0 },
  { id: "T-413", projectId: "p-4", title: "Sort order not announced", priority: "normal", assignee: "Ira Halvorsen", age: "3d", comments: 2 },
  { id: "T-414", projectId: "p-5", title: "Upload stalls above 50MB", priority: "high", assignee: "Ira Halvorsen", age: "4h", comments: 8 },
  { id: "T-415", projectId: "p-5", title: "Duplicate rows after import", priority: "high", assignee: "Noor Abadi", age: "1d", comments: 5 },
  { id: "T-416", projectId: "p-5", title: "Draft autosave too aggressive", priority: "low", assignee: "Sol Marchetti", age: "12d", comments: 1 },
  { id: "T-417", projectId: "p-5", title: "Column widths drift", priority: "normal", assignee: "Mira Vanterpool", age: "6d", comments: 3 },
  { id: "T-418", projectId: "p-5", title: "Dark mode misses the footer", priority: "low", assignee: "Tam Ekwueme", age: "10d", comments: 0 },
  { id: "T-419", projectId: "p-6", title: "Session expires without warning", priority: "normal", assignee: "Sol Marchetti", age: "5d", comments: 4 },
  { id: "T-420", projectId: "p-7", title: "Rate limit headers missing", priority: "normal", assignee: "Noor Abadi", age: "2d", comments: 2 },
  { id: "T-421", projectId: "p-7", title: "Search ranking feels random", priority: "high", assignee: "Ira Halvorsen", age: "8h", comments: 11 },
];

export const CUSTOMERS: readonly Customer[] = [
  { id: "c-1", name: "Northwind Freight", plan: "enterprise", seats: 240, mrr: 9_600, since: "2021", health: "good" },
  { id: "c-2", name: "Tasman Studios", plan: "team", seats: 18, mrr: 540, since: "2023", health: "good" },
  { id: "c-3", name: "Varda Analytics", plan: "enterprise", seats: 180, mrr: 7_200, since: "2020", health: "watch" },
  { id: "c-4", name: "Kestrel Labs", plan: "team", seats: 24, mrr: 720, since: "2022", health: "good" },
  { id: "c-5", name: "Orford Partners", plan: "free", seats: 3, mrr: 0, since: "2024", health: "watch" },
  { id: "c-6", name: "Halcyon Media", plan: "team", seats: 31, mrr: 930, since: "2023", health: "risk" },
  { id: "c-7", name: "Pike & Rowe", plan: "enterprise", seats: 310, mrr: 12_400, since: "2019", health: "good" },
  { id: "c-8", name: "Selvedge Co", plan: "free", seats: 2, mrr: 0, since: "2025", health: "good" },
  { id: "c-9", name: "Marrow Bioscience", plan: "team", seats: 12, mrr: 360, since: "2024", health: "risk" },
  { id: "c-10", name: "Quillon Energy", plan: "enterprise", seats: 155, mrr: 6_200, since: "2022", health: "good" },
  { id: "c-11", name: "Fenwick Retail", plan: "team", seats: 44, mrr: 1_320, since: "2021", health: "watch" },
  { id: "c-12", name: "Aldergrove Civic", plan: "free", seats: 5, mrr: 0, since: "2025", health: "good" },
];

export interface Analytics {
  readonly totalProjects: number;
  readonly activeProjects: number;
  readonly openTickets: number;
  readonly highPriority: number;
  readonly customers: number;
  readonly mrr: number;
}

export function analytics(): Analytics {
  return {
    totalProjects: PROJECTS.length,
    activeProjects: PROJECTS.filter((p) => p.status === "active").length,
    openTickets: TICKETS.length,
    highPriority: TICKETS.filter((t) => t.priority === "high").length,
    customers: CUSTOMERS.length,
    mrr: CUSTOMERS.reduce((sum, c) => sum + c.mrr, 0),
  };
}

export function projectsByStatus(status?: string): readonly Project[] {
  return status ? PROJECTS.filter((p) => p.status === status) : PROJECTS;
}

export function ticketsForProject(projectId?: string): readonly Ticket[] {
  return projectId ? TICKETS.filter((t) => t.projectId === projectId) : TICKETS;
}

export function projectName(projectId: string): string {
  return PROJECTS.find((p) => p.id === projectId)?.name ?? projectId;
}

/**
 * The text a client that cannot render the UI still sees.
 *
 * Every tool returns one. A UI-capable host shows the app; everything
 * else, including the model's own reading of the result, gets this.
 */
export function describeProjects(projects: readonly Project[]): string {
  if (projects.length === 0) return "No projects match.";
  return projects
    .map((p) => `${p.name} (${p.status}, owner ${p.owner}, ${p.openTickets} open)`)
    .join("\n");
}

export function describeTickets(tickets: readonly Ticket[]): string {
  if (tickets.length === 0) return "No tickets match.";
  return tickets.map((t) => `[${t.priority}] ${t.id} ${t.title} — ${t.assignee}`).join("\n");
}

export function describeAnalytics(value: Analytics): string {
  return (
    `${value.totalProjects} projects, ${value.activeProjects} active, ` +
    `${value.openTickets} open tickets (${value.highPriority} high priority), ` +
    `${value.customers} customers.`
  );
}

export function describeCustomers(customers: readonly Customer[]): string {
  if (customers.length === 0) return "No customers.";
  return customers.map((c) => `${c.name} (${c.plan}, ${c.seats} seats)`).join("\n");
}
