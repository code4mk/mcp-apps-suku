import type { SukuMocks } from "./types.js";

/**
 * Declare fixtures for a project.
 *
 * Identity at runtime; its value is the type checking. Fixtures are
 * typed against the project's `SukuToolMap`, so a mock that drifts from
 * the declared result is a compile error rather than a surprise when
 * the real server is connected.
 *
 * **Fixtures are committed source.** Never put real credentials,
 * tokens, customer data or production records in one.
 *
 * @example
 * ```ts
 * export default defineMocks({
 *   invocation: { toolName: "get_projects", input: { status: "active" } },
 *   tools: {
 *     get_projects: { structuredContent: { projects: [] } },
 *   },
 *   scenarios: {
 *     empty: { tools: { get_projects: { structuredContent: { projects: [] } } } },
 *     slow: { tools: { "*": { latency: 3000 } } },
 *     dark: { host: { theme: "dark" } },
 *   },
 * });
 * ```
 */
export function defineMocks(mocks: SukuMocks): SukuMocks {
  return mocks;
}
