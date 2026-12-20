import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { SukuCliError } from "../src/errors.js";
import { createProject, listTemplates, normalizeName } from "../src/create.js";

const ROOT = resolve(process.cwd());
const temporary: string[] = [];

/**
 * Scaffold inside the repository, not the system temp directory.
 *
 * Node resolves packages by walking up from the importing file, so a
 * project in /tmp cannot see react or the Suku packages at all. A real
 * user's project sits next to its own node_modules; this is the nearest
 * equivalent available here.
 */
function scratch(): string {
  const dir = mkdtempSync(join(ROOT, "node_modules", ".suku-create-"));
  temporary.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("listTemplates", () => {
  it("lists every template with a summary", () => {
    const templates = listTemplates();

    expect(templates.length).toBeGreaterThanOrEqual(5);
    expect(templates.map((t) => t.name)).toContain("basic");
    for (const template of templates) {
      expect(template.summary, `${template.name} has no summary`).toBeTruthy();
      expect(template.description, `${template.name} has no description`).toBeTruthy();
    }
  });

  it("puts basic first, as the default", () => {
    expect(listTemplates()[0]?.name).toBe("basic");
  });
});

describe("normalizeName", () => {
  it.each([
    ["My App", "my-app"],
    ["  spaced  ", "spaced"],
    ["Already-Fine", "already-fine"],
    ["weird!!chars??", "weird-chars"],
    ["--leading-and-trailing--", "leading-and-trailing"],
    ["", "suku-app"],
    ["!!!", "suku-app"],
  ])("turns %o into %o", (raw, expected) => {
    expect(normalizeName(raw)).toBe(expected);
  });
});

describe("createProject", () => {
  it("writes a complete project", () => {
    const dir = join(scratch(), "my-app");
    const result = createProject({ target: dir });

    expect(result.name).toBe("my-app");
    expect(result.template.name).toBe("basic");

    for (const file of [
      "package.json",
      "tsconfig.json",
      "suku.config.ts",
      "src/types.ts",
      "src/mocks/index.ts",
      "src/tools/greeting/index.tsx",
    ]) {
      expect(existsSync(join(dir, file)), `missing ${file}`).toBe(true);
    }
  });

  /**
   * npm will not publish a file called `.gitignore` — it is stripped
   * from the tarball. Templates therefore ship it under a name npm
   * carries, and the scaffolder renames it back. Without this, every
   * scaffolded project would commit node_modules.
   */
  it("restores .gitignore from the shipped name", () => {
    const dir = join(scratch(), "my-app");
    createProject({ target: dir });

    expect(existsSync(join(dir, ".gitignore"))).toBe(true);
    expect(existsSync(join(dir, "gitignore"))).toBe(false);
    expect(readFileSync(join(dir, ".gitignore"), "utf8")).toContain("node_modules");
  });

  it("substitutes the project name and leaves no placeholder", () => {
    const dir = join(scratch(), "weather-app");
    createProject({ target: dir });

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      name: string;
      dependencies: Record<string, string>;
    };
    expect(pkg.name).toBe("weather-app");

    for (const file of ["package.json", "README.md"]) {
      expect(readFileSync(join(dir, file), "utf8")).not.toContain("__SUKU_APP_NAME__");
    }
  });

  it("takes an explicit name over the directory name", () => {
    const dir = join(scratch(), "some-dir");
    const result = createProject({ target: dir, name: "My Weather App" });

    expect(result.name).toBe("my-weather-app");
  });

  it("depends on published versions, never the workspace protocol", () => {
    const dir = join(scratch(), "my-app");
    createProject({ target: dir });

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const all = { ...pkg.dependencies, ...pkg.devDependencies };

    for (const [name, range] of Object.entries(all)) {
      expect(range, `${name} still uses the workspace protocol`).not.toContain("workspace:");
    }
    expect(all["@code4mk-dev/mcp-suku-vite"]).toMatch(/^\^\d+\.\d+\.\d+$/);
  });

  /** A template that extends a path outside itself cannot compile. */
  it("inlines the compiler options instead of extending the repository", () => {
    const dir = join(scratch(), "my-app");
    createProject({ target: dir });

    const tsconfig = JSON.parse(readFileSync(join(dir, "tsconfig.json"), "utf8")) as {
      extends?: string;
      compilerOptions: Record<string, unknown>;
      include?: string[];
    };

    expect(tsconfig.extends).toBeUndefined();
    expect(tsconfig.compilerOptions["strict"]).toBe(true);
    expect(tsconfig.compilerOptions["jsx"]).toBe("react-jsx");
    // The repository's tests are not part of a scaffolded project.
    expect(tsconfig.include ?? []).not.toContain("tests/**/*");
  });

  it("does not carry the repository's own tests", () => {
    const dir = join(scratch(), "my-app");
    const result = createProject({ target: dir });

    expect(result.files.some((f) => f.startsWith("tests/"))).toBe(false);
  });

  it("refuses a non-empty directory", () => {
    const dir = join(scratch(), "occupied");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "something.txt"), "mine");

    expect(() => createProject({ target: dir })).toThrow(SukuCliError);
    expect(() => createProject({ target: dir })).toThrow(/not empty/);

    // And the file it refused to overwrite is untouched.
    expect(readFileSync(join(dir, "something.txt"), "utf8")).toBe("mine");
  });

  it("writes into a non-empty directory with force", () => {
    const dir = join(scratch(), "occupied");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "something.txt"), "mine");

    createProject({ target: dir, force: true });

    expect(existsSync(join(dir, "package.json"))).toBe(true);
    expect(existsSync(join(dir, "something.txt"))).toBe(true);
  });

  it("names the available templates when asked for one that does not exist", () => {
    const dir = join(scratch(), "my-app");

    expect(() => createProject({ target: dir, template: "nope" })).toThrow(/No template named "nope"/);
    expect(() => createProject({ target: dir, template: "nope" })).toThrow(/basic/);
  });

  /**
   * Somebody who scaffolds a project expects `pnpm dev` to work. The
   * multi-tool example builds through its own script to demonstrate the
   * programmatic API and had no dev script at all, so its template
   * shipped without one.
   */
  it.each(listTemplates().map((t) => t.name))("the %s template offers dev, build and preview", (name) => {
    const dir = join(scratch(), "app");
    createProject({ target: dir, template: name });

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };

    expect(pkg.scripts["dev"]).toBe("suku dev");
    expect(pkg.scripts["build"]).toMatch(/^suku build/);
    expect(pkg.scripts["preview"]).toBe("suku preview");
  });

  /** A script must not drive a file the template does not carry. */
  it.each(listTemplates().map((t) => t.name))("the %s template has no script for a missing file", (name) => {
    const dir = join(scratch(), "app");
    const result = createProject({ target: dir, template: name });
    const present = new Set(result.files);

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };

    for (const [script, command] of Object.entries(pkg.scripts)) {
      // Any local path the command mentions must actually be there.
      for (const match of command.matchAll(/(?:^|\s)((?:\.\/)?(?:src|server|scripts)\/[\w./-]+)/g)) {
        const file = match[1]!.replace(/^\.\//, "");
        expect(present.has(file), `${name}: script "${script}" runs missing ${file}`).toBe(true);
      }
    }
  });

  it.each(listTemplates().map((t) => t.name))("scaffolds the %s template", (name) => {
    const dir = join(scratch(), "app");
    const result = createProject({ target: dir, template: name });

    expect(result.template.name).toBe(name);
    expect(existsSync(join(dir, "package.json"))).toBe(true);
    expect(existsSync(join(dir, "suku.config.ts"))).toBe(true);
    expect(existsSync(join(dir, ".gitignore"))).toBe(true);
  });
});

describe("the templates match the examples", () => {
  /**
   * The templates are generated from the examples, which are built,
   * typed and tested on every commit. A hand-edited template would
   * drift from its example silently, and the first person to notice
   * would be someone whose scaffolded project does not compile.
   */
  it("passes the generator's own check", () => {
    const out = execFileSync(
      process.execPath,
      [resolve(ROOT, "scripts/build-templates.mjs"), "--check"],
      { cwd: ROOT, encoding: "utf8" },
    );

    expect(out).toContain("Templates match the examples");
  });
});

describe("a scaffolded project works", () => {
  /**
   * The test that matters.
   *
   * Everything above checks that files were written. This checks the
   * files are a project: that the config parses, the entry is
   * discovered, the fixtures load, TypeScript is satisfied and a real
   * build comes out the other end. A template that scaffolds perfectly
   * and does not build is worse than no template, because the person
   * who finds out is a beginner with nothing to compare against.
   */
  it.each(["basic", "multi-tool"])("the %s template builds", async (name) => {
    const dir = join(scratch(), "built-app");
    createProject({ target: dir, template: name });

    const { buildSuku } = await import("@code4mk-dev/mcp-suku-vite");
    const { loadConfig } = await import("@code4mk-dev/mcp-suku-vite/cli");

    // Load the scaffolded suku.config.ts exactly as the CLI does.
    const config = await loadConfig(dir);

    const result = await buildSuku({
      root: dir,
      config: { ...config, build: { ...config.build, outDir: join(dir, "dist") } },
      logger: () => undefined,
    });

    const entries = Object.keys(result.manifest.entries);
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      const page = join(dir, "dist", "apps", entry, "index.html");
      expect(existsSync(page), `no output for ${entry}`).toBe(true);

      const html = readFileSync(page, "utf8");
      expect(html).toContain('id="root"');
      // A production build must not carry the mock package.
      expect(html).not.toContain("mcp-suku-mock");
    }
  }, 120_000);

  /**
   * Every bare import in a template must be a declared dependency.
   *
   * A real typecheck would need the project's dependencies installed,
   * which means a network and minutes — not something this suite
   * should do. But the failure that test would catch is almost always
   * the same one: a template that imports a package it forgot to
   * declare, so `pnpm install && pnpm dev` fails on a fresh machine
   * and works on the machine it was written on.
   *
   * This checks that offline, for every template.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template declares every package it imports",
    (name) => {
      const dir = join(scratch(), "app");
      const result = createProject({ target: dir, template: name });

      const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const declared = new Set([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]);

      const missing = new Set<string>();
      for (const file of result.files) {
        if (!/\.tsx?$/.test(file)) continue;
        const source = readFileSync(join(dir, file), "utf8");

        for (const match of source.matchAll(/from\s+["']([^"'.][^"']*)["']/g)) {
          const specifier = match[1]!;
          if (specifier.startsWith("node:")) continue;
          // The build plugin generates this one; it is never installed.
          if (specifier.startsWith("virtual:")) continue;

          // "@scope/name/sub" and "name/sub" both resolve to a package.
          const parts = specifier.split("/");
          const bare = specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
          if (!declared.has(bare)) missing.add(`${bare} (in ${file})`);
        }
      }

      expect([...missing], `${name} imports packages it does not declare`).toEqual([]);
    },
  );

});
