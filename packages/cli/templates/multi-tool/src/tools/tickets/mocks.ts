import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../../types.js";

/**
 * Fixtures scoped to this entry, merged over `src/mocks/index.ts`.
 *
 * Only the invocation differs: opening this preview should look like a
 * host opening it from `get_tickets`, not from another tool.
 */
export default defineMocks({
  invocation: { toolName: "get_tickets", input: { projectId: "p-1" } },
});
