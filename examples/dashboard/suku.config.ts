import { defineSukuConfig } from "@code4mk-dev/mcp-suku-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

/**
 * A realistically-sized application.
 *
 * Three entries that each import the same shared component library.
 * Those components are compiled into every tool's bundle, duplicated by
 * design: a tool is a separately registered resource with its own
 * lifecycle, and a shared chunk would couple tools the protocol treats
 * as unrelated. `tests/size.test.ts` measures what that costs.
 */
export default defineSukuConfig({
  name: "ops-dashboard",
  mock: { enabled: "dev", latency: [150, 450] },
  vite: { plugins: [react(), tailwindcss()] },
});
