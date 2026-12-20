import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../types.js";
import { INCIDENTS, METRICS, TEAM, overviewFor, revenueFor } from "./data.js";

/**
 * Fixtures for the dashboard.
 *
 * **Fixtures are committed source.** Everything in `data.ts` is
 * invented. Shapes are checked against the `SukuToolMap` in
 * `src/types.ts`.
 */
export default defineMocks({
  invocation: { toolName: "get_overview", input: { window: "7d" } },

  host: { theme: "light", locale: "en-GB" },

  tools: {
    // Function fixtures, so the window and plan buttons actually work
    // in development rather than returning the same rows every time.
    get_overview: ({ window = "7d" }) => ({
      structuredContent: overviewFor(window),
    }),

    get_revenue: ({ plan }) => ({
      structuredContent: revenueFor(plan),
    }),

    get_team: { structuredContent: { members: TEAM } },
  },

  scenarios: {
    /** Every list empty: the state easiest to forget to design. */
    empty: {
      tools: {
        get_overview: ({ window = "7d" }) => ({
          structuredContent: {
            metrics: METRICS[window] ?? [],
            incidents: [],
            window,
            generatedAt: "09:41",
          },
        }),
        get_revenue: { structuredContent: { rows: [], total: 0, accounts: 0 } },
        get_team: { structuredContent: { members: [] } },
      },
    },

    /** Enough rows to show scrolling, and a search worth using. */
    large: {
      tools: {
        get_overview: ({ window = "7d" }) => ({
          structuredContent: {
            metrics: METRICS[window] ?? [],
            incidents: Array.from({ length: 80 }, (_, index) => ({
              ...INCIDENTS[index % INCIDENTS.length]!,
              id: `INC-L${1000 + index}`,
            })),
            window,
            generatedAt: "09:41",
          },
        }),
      },
    },

    /** Never resolves: the loading state stays on screen to design. */
    loading: { tools: { "*": { latency: "never" } } },

    /** Slow but finite: for disabled buttons and transitions. */
    slow: { tools: { "*": { latency: 2500 } } },

    /** Every call fails, so error states and retry are reachable. */
    failing: {
      tools: {
        "*": {
          isError: true,
          content: [{ type: "text", text: "The metrics service is unavailable." }],
        },
      },
    },

    dark: { host: { theme: "dark" } },

    /** No invocation: the UI opened before a tool produced a result. */
    standalone: { invocation: null },
  },
});
