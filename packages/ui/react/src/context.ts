import type { SukuError, SukuRuntime, SukuRuntimeStatus } from "@code4mk-dev/mcp-suku-core";
import { createContext } from "react";

export interface SukuContextValue {
  readonly runtime: SukuRuntime | null;
  readonly status: SukuRuntimeStatus;
  readonly error: SukuError | null;
}

export const SukuContext = createContext<SukuContextValue | null>(null);
SukuContext.displayName = "SukuContext";
