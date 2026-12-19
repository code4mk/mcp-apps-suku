import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../../..");
const MOCK = "@code4mk/mcp-suku-mock";

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

/**
 * The mock layer must never reach a production bundle. The lint rules
 * forbid the import; these assert the outcome, so the guarantee does not
 * rest on a rule someone can disable with a comment.
 */
describe("mock exclusion", () => {
  const production = ["core", "react"];

  it.each(production)("%s does not depend on the mock package", (name) => {
    const pkg = JSON.parse(
      readFileSync(join(root, "packages/ui", name, "package.json"), "utf8"),
    ) as Record<string, Record<string, string> | undefined>;

    for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
      expect(Object.keys(pkg[field] ?? {}), `${name}.${field}`).not.toContain(MOCK);
    }
  });

  it.each(production)("no built file of %s mentions the mock package", (name) => {
    const dist = join(root, "packages/ui", name, "dist");
    const built = filesUnder(dist).filter((f) => f.endsWith(".js") || f.endsWith(".d.ts"));

    // Guards against the test passing because nothing was built.
    expect(built.length, `${name} has no build output to check`).toBeGreaterThan(0);

    for (const file of built) {
      expect(readFileSync(file, "utf8"), file).not.toContain(MOCK);
    }
  });

  it("no production source file imports the mock package", () => {
    for (const name of production) {
      const sources = filesUnder(join(root, "packages/ui", name, "src"));
      for (const file of sources) {
        expect(readFileSync(file, "utf8"), file).not.toContain(MOCK);
      }
    }
  });
});
