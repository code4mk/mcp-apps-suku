import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly status: "active" | "paused" | "done";
  readonly owner: string;
}

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    get_project: {
      input: { projectId: string };
      result: { project: Project };
    };
    update_project: {
      input: { projectId: string; name?: string; status?: Project["status"] };
      result: { project: Project; changed: string[] };
    };
    delete_project: {
      input: { projectId: string };
      result: { deleted: true; projectId: string };
    };
  }
}

type _ToolsAreTyped = AssertToolsTyped<
  "get_project" | "update_project" | "delete_project"
>;
const _toolsAreTyped: _ToolsAreTyped = true;
void _toolsAreTyped;

export {};
