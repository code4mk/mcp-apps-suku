import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve, sep } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { SukuCliError } from "../src/errors.js";
import { createProject, defaultTemplate, listTemplates, normalizeName } from "../src/create.js";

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

    /*
     * The names, not a count. A bare `length >= n` fails whenever a
     * template is added or removed and says nothing about which, so it
     * is a chore rather than a check.
     */
    expect(templates.map((t) => t.name).sort()).toEqual([
      "basic",
      "dashboard",
      "mock-only",
      "multi-tool",
    ]);
    for (const template of templates) {
      expect(template.summary, `${template.name} has no summary`).toBeTruthy();
      expect(template.description, `${template.name} has no description`).toBeTruthy();
    }
  });

  it("lists basic first, simplest to richest", () => {
    expect(listTemplates()[0]?.name).toBe("basic");
  });

  /*
   * Position and default are separate on purpose: the list is a ramp for
   * someone reading it, the default is what a bare `suku create` produces.
   * These two assertions are what stop a reorder from quietly changing the
   * second — exactly one template is marked, and it is this one.
   */
  it("defaults to multi-tool, and marks exactly one default", () => {
    const templates = listTemplates();
    expect(templates.filter((entry) => entry.default === true)).toHaveLength(1);
    expect(defaultTemplate(templates)?.name).toBe("multi-tool");
  });

  it("creates the default template when none is named", () => {
    const result = createProject({ target: join(scratch(), "unnamed") });
    expect(result.template.name).toBe("multi-tool");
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
    // Named, not defaulted: this test is about the files basic lays down,
    // and should not start failing the day the default changes.
    const result = createProject({ target: dir, template: "basic" });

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
  /*
   * A scaffolded project is standalone: it has no workspace root above it to
   * supply anything its package.json forgot. The repository's own typecheck
   * cannot catch that, because here the root does supply it — which is how
   * `types: ["node"]` shipped for several releases without @types/node, and
   * every scaffolded project failed `pnpm typecheck` on the first run.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template declares a package for every type it names",
    (name) => {
      const dir = join(scratch(), name);
      createProject({ target: dir, template: name });

      // Plain JSON, deliberately not comment-stripped: a glob like
      // "src/**/*" contains /* and */, and a comment regex eats the file.
      const tsconfig = JSON.parse(readFileSync(join(dir, "tsconfig.json"), "utf8"));
      const types: string[] = tsconfig.compilerOptions.types;
      const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      const declared = new Set([
        ...Object.keys(manifest.dependencies ?? {}),
        ...Object.keys(manifest.devDependencies ?? {}),
      ]);

      for (const type of types) {
        // "node" means @types/node; a scoped entry may name a subpath.
        const pkg = type.startsWith("@")
          ? type.split("/").slice(0, 2).join("/")
          : `@types/${type}`;
        expect(declared.has(pkg), `${name}: tsconfig names "${type}" but nothing declares ${pkg}`).toBe(
          true,
        );
      }
    },
  );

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

/** The host style variables the MCP Apps SDK declares, read from its types. */
function hostStyleVariables(): Set<string> {
  // The package does not export package.json, so resolve an entry
  // point it does export and walk up from there.
  const require = createRequire(import.meta.url);
  const entry = require.resolve("@modelcontextprotocol/ext-apps");
  const root = entry.slice(0, entry.indexOf(`${sep}dist${sep}`));
  const declaration = join(root, "dist", "src", "spec.types.d.ts");
  const source = readFileSync(declaration, "utf8");

  const union = /export type McpUiStyleVariableKey\s*=([^;]*);/.exec(source);
  if (!union) throw new Error(`No McpUiStyleVariableKey in ${declaration}`);

  return new Set([...union[1]!.matchAll(/"(--[\w-]+)"/g)].map((m) => m[1]!));
}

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
  /**
   * Tailwind must be told where the components are.
   *
   * Suku builds each entry with Vite's root inside `node_modules`, and
   * Tailwind's automatic source detection skips `node_modules`. Without
   * an `@source`, the build still succeeds and the stylesheet contains
   * none of the classes the components use — a UI that is simply
   * unstyled, with nothing failing to say so. That is exactly the kind
   * of break a test has to catch, because a passing build will not.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template points Tailwind at its sources",
    (name) => {
      const dir = join(scratch(), "app");
      const result = createProject({ target: dir, template: name });

      const sheets = result.files.filter((file) => file.endsWith(".css"));
      expect(sheets.length, `${name} has no stylesheet`).toBeGreaterThan(0);

      const entry = sheets
        .map((file) => readFileSync(join(dir, file), "utf8"))
        .find((css) => css.includes("@import \"tailwindcss\""));

      expect(entry, `${name} imports no Tailwind stylesheet`).toBeDefined();
      expect(entry).toMatch(/@source\s+"/);
    },
  );

  /**
   * A variable the stylesheet reads but never defines must come from
   * the host — so it has to be a name the host actually sends.
   *
   * An earlier version of these stylesheets invented its own prefix,
   * `--mcp-color-background`. Every one of those silently fell through
   * to its hardcoded fallback: no host colour was ever used, nothing
   * failed, and the only symptom was a UI that did not match its host.
   * The names are checked here against the SDK's own declaration, so
   * this breaks if the spec renames one.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template reads only host variables that exist",
    (name) => {
      const dir = join(scratch(), "app");
      const result = createProject({ target: dir, template: name });

      const known = hostStyleVariables();
      expect(known.size, "no host variables found in the SDK").toBeGreaterThan(20);

      for (const file of result.files.filter((f) => f.endsWith(".css"))) {
        const css = readFileSync(join(dir, file), "utf8");

        const defined = new Set([...css.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]!));
        const read = new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]!));

        for (const variable of read) {
          if (defined.has(variable)) continue; // Our own.
          expect(
            known.has(variable),
            `${file} reads ${variable}, which no host sends`,
          ).toBe(true);
        }
      }
    },
  );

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

      // Tailwind ran, and found the components rather than nothing.
      const styles = join(dir, "dist", "apps", entry, "assets");
      const sheet = readdirSync(styles).find((file) => file.endsWith(".css"));
      expect(sheet, `${entry} built no stylesheet`).toBeDefined();

      const css = readFileSync(join(styles, sheet!), "utf8");
      expect(css).toContain("tailwindcss v4");
      expect(css, "Tailwind emitted no utilities: it scanned nothing").toContain("text-muted");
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
          // The project's own path alias, not a package. The test below
          // checks that it is actually configured, so skipping it here
          // cannot hide a broken alias.
          if (specifier.startsWith("@/")) continue;

          // "@scope/name/sub" and "name/sub" both resolve to a package.
          const parts = specifier.split("/");
          const bare = specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
          if (!declared.has(bare)) missing.add(`${bare} (in ${file})`);
        }
      }

      expect([...missing], `${name} imports packages it does not declare`).toEqual([]);
    },
  );

  /**
   * The `@` alias has to be declared twice, and both are load-bearing.
   *
   * Vite resolves it when building; TypeScript resolves it for `tsc`
   * and the editor. A template with only one of the two either fails to
   * build or shows errors in an editor for code that builds fine — and
   * since the sources import `@/…`, the dependency test above skips
   * those specifiers, so nothing else here would notice.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template configures the @ alias for both Vite and TypeScript",
    (name) => {
      const dir = join(scratch(), "app");
      createProject({ target: dir, template: name });

      const tsconfig = JSON.parse(readFileSync(join(dir, "tsconfig.json"), "utf8")) as {
        compilerOptions?: { paths?: Record<string, string[]> };
      };
      expect(
        tsconfig.compilerOptions?.paths?.["@/*"],
        `${name} tsconfig.json is missing the @/* path`,
      ).toEqual(["./src/*"]);

      const config = readFileSync(join(dir, "suku.config.ts"), "utf8");
      expect(config, `${name} suku.config.ts is missing the @ alias`).toMatch(
        /alias:\s*\{\s*"@":/,
      );
      /*
       * Absolute, not "./src". Suku builds each entry with Vite's root
       * set to a staging directory under node_modules/.suku, so a
       * relative alias resolves against that and finds nothing.
       */
      expect(config, `${name} resolves the @ alias relative to the build root`).toContain(
        'fileURLToPath(new URL("./src", import.meta.url))',
      );
    },
  );

  /**
   * Components live one per file, behind a barrel.
   *
   * The layout is a convention rather than something Suku enforces, so
   * nothing else would notice if a template regressed to one file
   * holding every component — which is what the templates looked like
   * before, and what a view.tsx grows back into if nobody is watching.
   */
  it.each(listTemplates().map((t) => t.name))(
    "the %s template splits components one per file behind a barrel",
    (name) => {
      const dir = join(scratch(), "app");
      createProject({ target: dir, template: name });

      const components = join(dir, "src", "components");
      expect(existsSync(components), `${name} has no src/components`).toBe(true);

      const files = readdirSync(components);
      const barrel = join(components, "index.ts");
      expect(existsSync(barrel), `${name} components has no index.ts`).toBe(true);

      const tsx = files.filter((file) => file.endsWith(".tsx"));
      expect(tsx.length, `${name} should split components across files`).toBeGreaterThan(1);

      /*
       * The barrel re-exports and nothing else. A side effect in it —
       * the stylesheet being the tempting one — is pulled into every
       * entry that imports any component, which defeats tree-shaking
       * for everything behind it.
       */
      const index = readFileSync(barrel, "utf8");
      const code = index.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
      for (const line of code.split("\n").map((l) => l.trim()).filter(Boolean)) {
        expect(line, `${name} components/index.ts should only re-export: ${line}`).toMatch(
          /^export \{/,
        );
      }
    },
  );
});
