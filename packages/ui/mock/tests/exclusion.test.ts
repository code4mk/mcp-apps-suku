import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../../../..");
const MOCK = "@code4mk-dev/mcp-suku-mock";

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
  /** Published packages, by name and location. */
  const production: ReadonlyArray<readonly [string, string]> = [
    ["core", "packages/ui/core"],
    ["react", "packages/ui/react"],
    ["vite", "packages/vite"],
  ];

  it.each(production)("%s does not depend on the mock package", (name, dir) => {
    const pkg = JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8")) as Record<
      string,
      Record<string, string> | undefined
    >;

    for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
      expect(Object.keys(pkg[field] ?? {}), `${name}.${field}`).not.toContain(MOCK);
    }
  });

  /**
   * The vite package is excluded here on purpose: it *generates* an
   * import of the mock package for development builds, so the name
   * appears in its output by design. What matters for it is the
   * dependency check above, and the build test asserting the name never
   * reaches a production bundle.
   */
  it.each(production.filter(([name]) => name !== "vite"))(
    "no built file of %s mentions the mock package",
    (name, dir) => {
      const dist = join(root, dir, "dist");
      const built = filesUnder(dist).filter(
        (f) => f.endsWith(".js") || f.endsWith(".d.ts"),
      );

      // Guards against the test passing because nothing was built.
      expect(built.length, `${name} has no build output to check`).toBeGreaterThan(0);

      for (const file of built) {
        expect(readFileSync(file, "utf8"), file).not.toContain(MOCK);
      }
    },
  );

  it("no production source file imports the mock package", () => {
    for (const [name, dir] of production) {
      if (name === "vite") continue;
      for (const file of filesUnder(join(root, dir, "src"))) {
        expect(readFileSync(file, "utf8"), file).not.toContain(MOCK);
      }
    }
  });

  /**
   * The vite package may name the mock package only inside the module it
   * generates for development, never as a real import of its own.
   */
  it("vite names the mock package only in generated code", () => {
    for (const file of filesUnder(join(root, "packages/vite/src"))) {
      const source = readFileSync(file, "utf8");
      if (!source.includes(MOCK)) continue;
      expect(file, file).toMatch(/virtual\.ts$|plugin\.ts$|validate\.ts$/);
      expect(source, file).not.toMatch(new RegExp(`^\\s*import .*${MOCK}`, "m"));
    }
  });
});
