import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../../types.js";

/** Scoped fixtures: this preview opens from `search_messages`. */
export default defineMocks({
  invocation: { toolName: "search_messages", input: { query: "roadmap" } },
});
