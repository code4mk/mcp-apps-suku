import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { buildSuku } from "../src/build.js";
import { INJECTED_ENV_KEYS } from "../src/plugin.js";
import { cleanupTemp, copyFixture } from "./helpers.js";

afterAll(cleanupTemp);

/** Every byte the build produced, so nothing can hide in an asset. */
function outputText(dir: string): string {
  const parts: string[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else parts.push(readFileSync(path, "utf8"));
    }
  };
  walk(dir);
  return parts.join("\n");
}

async function buildWith(env: string, source?: string): Promise<string> {
  const root = copyFixture();
  writeFileSync(join(root, ".env"), env);
  if (source) writeFileSync(join(root, "src/tools/projects/index.ts"), source);

  const outDir = join(root, "dist");
  await buildSuku({
    root,
    logger: () => undefined,
    config: { name: "sec-app", build: { outDir } },
  });
  return outputText(outDir);
}

describe("requirement 3 — no secrets in frontend builds", () => {
  /**
   * `SUKU_` is the project's own prefix, so a developer will put
   * project-related values behind it. Vite exposes every variable with
   * the configured prefix to client code, which would turn
   * `SUKU_API_KEY` into a string in a document anyone who can read the
   * resource can read.
   */
  it("keeps an undocumented SUKU_ variable out of the bundle", async () => {
    const output = await buildWith(
      "SUKU_API_KEY=supersecretvalue123\nSUKU_DB_PASSWORD=hunter2\n",
      `const root = document.getElementById("root");
       root?.setAttribute("data-entry", "projects");
       root?.setAttribute("data-key", String(import.meta.env.SUKU_API_KEY));
      `,
    );

    expect(output).not.toContain("supersecretvalue123");
    expect(output).not.toContain("hunter2");
  }, 120_000);

  it("keeps an unprefixed variable out of the bundle", async () => {
    const output = await buildWith(
      "DATABASE_URL=postgres://u:supersecretpassword@localhost/db\n",
    );
    expect(output).not.toContain("supersecretpassword");
  }, 120_000);

  /**
   * An explicit, documented namespace for values a consumer *wants* in
   * the bundle. Without one, the only way to pass a public value is to
   * widen the prefix again, which is how the leak above gets reinvented.
   */
  it("exposes a SUKU_PUBLIC_ variable, which is the opt-in", async () => {
    const output = await buildWith(
      "SUKU_PUBLIC_BRAND=acme-corp\nSUKU_API_KEY=stillsecret456\n",
      `const root = document.getElementById("root");
       root?.setAttribute("data-entry", "projects");
       root?.setAttribute("data-brand", String(import.meta.env.SUKU_PUBLIC_BRAND));
      `,
    );

    expect(output).toContain("acme-corp");
    expect(output).not.toContain("stillsecret456");
  }, 120_000);

  it("injects only the documented settings keys", () => {
    for (const key of INJECTED_ENV_KEYS) {
      expect(key.startsWith("SUKU_")).toBe(true);
    }
    // These are read by tooling to decide the build; they are not passed
    // through to the client as environment values.
    expect(INJECTED_ENV_KEYS).toContain("SUKU_MOCK");
    expect(INJECTED_ENV_KEYS).not.toContain("SUKU_API_KEY");
  });
});

describe("requirement 22 — no fixture data in production output", () => {
  it("leaves fixture values out of a production build", async () => {
    const root = copyFixture();
    writeFileSync(
      join(root, "src/mocks/index.ts"),
      `import { defineMocks } from "@code4mk-dev/mcp-suku-mock";
       export default defineMocks({
         tools: { get_projects: { structuredContent: { marker: "FIXTURE_ONLY_MARKER_9z" } } },
       });
      `,
    );

    const outDir = join(root, "dist");
    await buildSuku({
      root,
      logger: () => undefined,
      config: { name: "sec-app", build: { outDir } },
    });

    const output = outputText(outDir);
    expect(output).not.toContain("FIXTURE_ONLY_MARKER_9z");
    expect(output).not.toContain("mcp-suku-mock");
  }, 120_000);
});

describe("criterion 24 — a project without the mock package", () => {
  /**
   * Builds with the mock package unresolvable.
   *
   * Asserting the output has no reference to it is weaker than it
   * sounds: the build could still have resolved, loaded and tree-shaken
   * it, which would fail for a consumer who never installed it. Aliasing
   * it to a path that does not exist makes any attempt to resolve it a
   * build error, so a passing build proves it was never needed.
   */
  it("builds when @code4mk-dev/mcp-suku-mock cannot be resolved at all", async () => {
    const root = copyFixture();
    const outDir = join(root, "dist");

    await buildSuku({
      root,
      logger: () => undefined,
      config: {
        name: "no-mock-app",
        // No `mock` block at all, as a project that never wanted one.
        build: { outDir },
        vite: {
          resolve: {
            alias: {
              "@code4mk-dev/mcp-suku-mock": join(root, "this-path-does-not-exist.js"),
            },
          },
        },
      },
    });

    const output = outputText(outDir);
    expect(output).not.toContain("mcp-suku-mock");
    expect(output).toContain('id="root"');
  }, 120_000);

  /** And the same project still has a working transport seam. */
  it("emits a runtime module that uses the real bridge", async () => {
    const root = copyFixture();
    const outDir = join(root, "dist");

    await buildSuku({
      root,
      logger: () => undefined,
      config: { name: "no-mock-app", build: { outDir } },
    });

    const output = outputText(outDir);
    expect(output).not.toContain("createMockRuntime");
    expect(output).not.toContain("mountInspector");
  }, 120_000);
});

describe("the unresolvable-alias check is not vacuous", () => {
  /**
   * The same alias with mocking *on* must fail the build.
   *
   * Without this, the test above would pass even if the alias were
   * ignored — and it would then be asserting nothing at all.
   */
  it("fails when mocking is on and the mock package cannot resolve", async () => {
    const root = copyFixture();

    await expect(
      buildSuku({
        root,
        logger: () => undefined,
        mock: true,
        config: {
          name: "no-mock-app",
          build: { outDir: join(root, "dist") },
          vite: {
            resolve: {
              alias: {
                "@code4mk-dev/mcp-suku-mock": join(root, "this-path-does-not-exist.js"),
              },
            },
          },
        },
      }),
    ).rejects.toThrow();
  }, 120_000);
});
