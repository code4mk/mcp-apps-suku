// Deliberately wrong: importing the mock layer from a production entry.
import { createMockRuntime } from "@code4mk-dev/mcp-suku-mock";

export const runtime = createMockRuntime({});
