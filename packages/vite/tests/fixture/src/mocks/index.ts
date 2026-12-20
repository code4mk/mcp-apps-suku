import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

export const FIXTURE_SECRET = "fixture-only-marker-do-not-ship";

export default defineMocks({
  invocation: { toolName: "get_projects", input: { status: "active" } },
  tools: {
    get_projects: {
      structuredContent: { projects: [{ id: FIXTURE_SECRET }] },
    },
  },
  scenarios: { empty: { tools: { get_projects: { structuredContent: { projects: [] } } } } },
});
