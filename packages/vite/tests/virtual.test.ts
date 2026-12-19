import { describe, expect, it } from "vitest";

import { runtimeModule } from "../src/virtual.js";

describe("the generated module is valid JavaScript", () => {
  /**
   * Generated code is written inside template literals, where an escape
   * is read twice. A lost backslash turned `/\/$/` into `//$/`, which
   * only surfaced as a Vite parse error in a browser test.
   */
  function parses(code: string): void {
    const body = code
      .split("\n")
      .filter((line) => !line.startsWith("import "))
      .join("\n")
      .replace(/^export /gm, "");
    expect(() => new Function(body)).not.toThrow();
  }

  it("parses on the production branch", () => {
    parses(runtimeModule({ mock: false, fixtures: [] }));
  });

  it("parses on the mock branch", () => {
    parses(
      runtimeModule({
        mock: true,
        fixtures: ["/a/one.ts", "/a/two.ts"],
        scenario: "empty",
        latency: [10, 20],
      }),
    );
  });

  it("parses on the dev branch, with and without the inspector", () => {
    const options = {
      mock: true,
      fixtures: [],
      entryFixtures: { projects: ["/a/one.ts"], tickets: ["/a/one.ts", "/a/two.ts"] },
    } as const;

    parses(runtimeModule(options));
    parses(runtimeModule({ ...options, inspector: true }));
  });

  it("parses with an entry id that needs escaping", () => {
    parses(
      runtimeModule({
        mock: true,
        fixtures: [],
        entryFixtures: { 'odd"id': ["/a/one.ts"] },
        devPrefix: "/__suku/",
      }),
    );
  });
});
