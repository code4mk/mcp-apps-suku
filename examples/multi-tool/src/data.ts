/**
 * The demo dataset.
 *
 * Both servers and the fixtures read from here, so the mocked UI and the
 * served UI show the same thing. In a real project the server reads a
 * database and the fixtures are written by hand; the parity test then
 * has something real to check.
 */

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly status: "active" | "paused" | "done";
  readonly owner: string;
  readonly openTickets: number;
}

export interface Ticket {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly priority: "low" | "normal" | "high";
}

export interface Customer {
  readonly id: string;
  readonly name: string;
  readonly plan: "free" | "team" | "enterprise";
}

export const PROJECTS: readonly Project[] = [
  { id: "p-1", name: "Atlas", status: "active", owner: "ren", openTickets: 3 },
  { id: "p-2", name: "Borealis", status: "paused", owner: "kai", openTickets: 1 },
  { id: "p-3", name: "Cirrus", status: "done", owner: "ren", openTickets: 0 },
];

export const TICKETS: readonly Ticket[] = [
  { id: "t-1", projectId: "p-1", title: "Search times out", priority: "high" },
  { id: "t-2", projectId: "p-1", title: "Export loses column order", priority: "normal" },
  { id: "t-3", projectId: "p-2", title: "Stale avatar cache", priority: "low" },
];

export const CUSTOMERS: readonly Customer[] = [
  { id: "c-1", name: "Northwind", plan: "enterprise" },
  { id: "c-2", name: "Tasman", plan: "team" },
];

export interface Analytics {
  readonly totalProjects: number;
  readonly activeProjects: number;
  readonly openTickets: number;
}

export function analytics(): Analytics {
  return {
    totalProjects: PROJECTS.length,
    activeProjects: PROJECTS.filter((p) => p.status === "active").length,
    openTickets: TICKETS.length,
  };
}

export function projectsByStatus(status?: string): readonly Project[] {
  return status ? PROJECTS.filter((p) => p.status === status) : PROJECTS;
}

export function ticketsForProject(projectId?: string): readonly Ticket[] {
  return projectId ? TICKETS.filter((t) => t.projectId === projectId) : TICKETS;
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
  return tickets.map((t) => `[${t.priority}] ${t.title}`).join("\n");
}

export function describeAnalytics(value: Analytics): string {
  return (
    `${value.totalProjects} projects, ${value.activeProjects} active, ` +
    `${value.openTickets} open tickets.`
  );
}

export function describeCustomers(customers: readonly Customer[]): string {
  return customers.map((c) => `${c.name} (${c.plan})`).join("\n");
}
