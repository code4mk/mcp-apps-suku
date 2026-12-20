import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../../types.js";

/** Scoped fixtures: this preview opens from `get_team`. */
export default defineMocks({
  invocation: { toolName: "get_team", input: {} },
});
