import { defineMocks } from "@code4mk-dev/mcp-suku-mock";

import "../types.js";
import type { Project } from "../types.js";

/**
 * Fixtures for all three tools.
 *
 * **Fixtures are committed source.** Everything here is invented.
 *
 * The scenarios are the point of this example: each one opens the same
 * UI from a different tool, which is the only thing that changes what
 * the UI renders.
 */
const PROJECT: Project = {
  id: "p-1",
  name: "Atlas",
  status: "active",
  owner: "ren",
};

export default defineMocks({
  // The default preview: opened from get_project.
  invocation: { toolName: "get_project", input: { projectId: "p-1" } },

  host: { theme: "light", locale: "en-GB" },

  tools: {
    get_project: { structuredContent: { project: PROJECT } },

    update_project: ({ projectId, name, status }) => ({
      structuredContent: {
        project: {
          ...PROJECT,
          id: projectId,
          ...(name === undefined ? {} : { name }),
          ...(status === undefined ? {} : { status }),
        },
        changed: [
          ...(name === undefined ? [] : ["name"]),
          ...(status === undefined ? [] : ["status"]),
        ],
      },
    }),

    delete_project: ({ projectId }) => ({
      structuredContent: { deleted: true, projectId },
    }),
  },

  scenarios: {
    /** The same resource, opened by the update tool. */
    updated: {
      invocation: {
        toolName: "update_project",
        input: { projectId: "p-1", status: "done" },
      },
    },

    /** And by the delete tool. */
    deleted: {
      invocation: { toolName: "delete_project", input: { projectId: "p-1" } },
    },

    /** A tool this UI has no branch for: the fallback must be visible. */
    unknown: {
      invocation: { toolName: "archive_project" as "get_project", input: { projectId: "p-1" } },
    },

    /** No invocation: the UI is open before any tool has produced one. */
    standalone: { invocation: null },

    dark: { host: { theme: "dark" } },

    slow: { tools: { "*": { latency: 2000 } } },
  },
});
