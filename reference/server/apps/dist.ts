import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Where a given example's build lands.
 *
 * These servers used to sit inside the example they served, so `../dist`
 * was enough. They live here now — one place showing how to serve a Suku
 * build — so the example has to be named, and the failure when it has not
 * been built says so rather than surfacing as an empty manifest.
 */
export function exampleDist(example: string): string {
  const dir = fileURLToPath(new URL(`../../../examples/${example}/dist/`, import.meta.url));
  if (!existsSync(`${dir}suku-manifest.json`)) {
    throw new Error(`No build in ${dir}. Run \`pnpm --filter ...${example} build\` first.`);
  }
  return dir;
}
