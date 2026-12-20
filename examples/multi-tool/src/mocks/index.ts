import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import {
  CUSTOMERS,
  PROJECTS,
  TICKETS,
  analytics,
  projectsByStatus,
  ticketsForProject,
} from "../data.js";
import "../types.js";

/**
 * Fixtures for development.
 *
 * They read the same dataset the servers do, so what a developer sees
 * without a server matches what a host will show with one. In a project
 * with a real database these would be hand-written, and the parity test
 * is what keeps them honest.
 *
 * Fixtures are committed source: never put real credentials, customer
 * data or production records in one.
 */
export default defineMocks({
  // The default for any entry without its own mocks.ts; each tool
  // directory overrides it with the tool that would have opened it.
  invocation: { toolName: "get_projects", input: { status: "active" } },

  host: { theme: "light", locale: "en-US" },

  tools: {
    get_projects: (args) => ({
      structuredContent: { projects: [...projectsByStatus(args.status)] },
    }),
    get_analytics: { structuredContent: analytics() },
    get_tickets: (args) => ({
      structuredContent: { tickets: [...ticketsForProject(args.projectId)] },
    }),
    get_customers: { structuredContent: { customers: [...CUSTOMERS] } },
  },

  scenarios: {
    empty: {
      tools: {
        get_projects: { structuredContent: { projects: [] } },
        get_tickets: { structuredContent: { tickets: [] } },
      },
    },

    slow: { tools: { "*": { latency: 1500 } } },

    loading: { tools: { "*": { latency: "never" } } },

    failing: {
      tools: {
        "*": {
          isError: true,
          content: [{ type: "text", text: "The upstream service is unavailable." }],
        },
      },
    },

    // Every tool has data, but the UI was opened on its own.
    standalone: { invocation: null },

    dark: { host: { theme: "dark" } },

    large: {
      tools: {
        get_projects: {
          structuredContent: {
            projects: Array.from({ length: 50 }, (_, index) => ({
              ...PROJECTS[index % PROJECTS.length]!,
              id: `p-${index}`,
              name: `Project ${index + 1}`,
            })),
          },
        },
      },
    },

    busy: {
      tools: {
        get_tickets: { structuredContent: { tickets: [...TICKETS, ...TICKETS] } },
      },
    },
  },
});
