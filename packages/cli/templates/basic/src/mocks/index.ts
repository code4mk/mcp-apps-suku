import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../types.js";

/**
 * Fixtures for development.
 *
 * **These are committed source.** Never put real credentials, tokens,
 * customer data or production records here.
 *
 * Shapes are checked against the `SukuToolMap` in `src/types.ts`, so a
 * fixture that drifts from the declared result is a compile error.
 */
export default defineMocks({
  // The tool call that opened the UI, as a host would deliver it.
  invocation: { toolName: "greet", input: { name: "Ada" } },

  host: { theme: "light", locale: "en-GB" },

  tools: {
    greet: {
      structuredContent: {
        message: "Hello, Ada.",
        language: "English",
        formal: false,
      },
    },
  },

  scenarios: {
    formal: {
      invocation: { toolName: "greet", input: { name: "Ada", formal: true } },
      tools: {
        greet: {
          structuredContent: {
            message: "Good afternoon, Ada.",
            language: "English",
            formal: true,
          },
        },
      },
    },

    // No invocation at all: the state a host reaches when it renders the
    // UI before the tool has produced a result.
    pending: { invocation: null },

    dark: { host: { theme: "dark" } },

    slow: { tools: { "*": { latency: 2000 } } },
  },
});
