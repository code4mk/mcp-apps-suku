/**
 * Types for Suku's virtual modules.
 *
 * Add to a project's `tsconfig.json`:
 * `"types": ["@code4mk-dev/mcp-suku-vite/client"]`
 */
declare module "virtual:suku/runtime" {
  import type { SukuRuntime } from "@code4mk-dev/mcp-suku-core";

  /** True when the build resolved to the mock transport. */
  export const isMock: boolean;
  /** The scenario baked in at build time, if any. */
  export const scenario: string | null;
  /** Build a runtime for the transport this build resolved to. */
  export function createRuntime(): SukuRuntime;
}

interface ImportMetaEnv {
  readonly SUKU_MOCK: boolean;
  readonly SUKU_SCENARIO: string | null;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
