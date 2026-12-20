import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../types.js";
import { MESSAGES, matching, unreadCount } from "./data.js";

/**
 * Every fixture for this project.
 *
 * **Fixtures are committed source.** Never put real credentials,
 * tokens, customer data or production records here. The data in
 * `data.ts` is invented for this purpose.
 *
 * Shapes are checked against the `SukuToolMap` in `src/types.ts`, so a
 * fixture that drifts from a declared result is a compile error.
 */
export default defineMocks({
  invocation: { toolName: "list_messages", input: { folder: "inbox" } },

  host: { theme: "light", locale: "en-GB", capabilities: { viewState: { maxBytes: 4096 } } },

  tools: {
    list_messages: {
      structuredContent: { messages: MESSAGES, unread: unreadCount(MESSAGES) },
    },

    // A function fixture, so the result depends on the arguments —
    // which is what makes the search UI feel real in development.
    search_messages: ({ query }) => ({
      structuredContent: { messages: matching(query), query },
    }),

    draft_message: ({ to, subject }) => ({
      structuredContent: {
        draft: {
          to,
          subject: subject ?? "",
          body: "",
        },
      },
    }),

    get_settings: {
      structuredContent: {
        signature: "— sent from a mock",
        digest: "daily",
        address: "someone@example.invalid",
      },
    },
  },

  scenarios: {
    /** Every list is empty: the state that is easiest to forget to design. */
    empty: {
      tools: {
        list_messages: { structuredContent: { messages: [], unread: 0 } },
        search_messages: ({ query }) => ({
          structuredContent: { messages: [], query },
        }),
      },
    },

    /** Enough rows to show scrolling and truncation. */
    large: {
      tools: {
        list_messages: {
          structuredContent: {
            messages: Array.from({ length: 60 }, (_, index) => ({
              ...MESSAGES[index % MESSAGES.length]!,
              id: `m-large-${index}`,
              unread: index % 3 === 0,
            })),
            unread: 20,
          },
        },
      },
    },

    /** Never resolves, so the loading state stays on screen to design. */
    loading: { tools: { "*": { latency: "never" } } },

    /** Slow but finite: for transitions and disabled states. */
    slow: { tools: { "*": { latency: 2500 } } },

    /**
     * Every call fails, so error states are reachable.
     *
     * `isError` with a text block is what a real server returns for a
     * tool-level failure, so the UI sees exactly what it would in
     * production.
     */
    failing: {
      tools: {
        "*": {
          isError: true,
          content: [{ type: "text", text: "The mail service is unavailable." }],
        },
      },
    },

    dark: { host: { theme: "dark" } },

    /** A host with no view state: the settings UI must degrade. */
    "no-viewstate": { host: { capabilities: {} } },

    /** No invocation at all, as a host rendering the UI early would do. */
    standalone: { invocation: null },
  },
});
