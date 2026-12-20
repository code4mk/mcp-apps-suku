import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../../types.js";

/**
 * Fixtures scoped to this entry, merged over `src/mocks/index.ts`.
 *
 * Only the invocation differs: opening this preview should look like a
 * host opening it from `draft_message`, not from the inbox.
 */
export default defineMocks({
  invocation: {
    toolName: "draft_message",
    input: { to: "wren@example.invalid", subject: "Re: quarterly roadmap" },
  },
});
