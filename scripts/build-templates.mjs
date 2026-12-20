#!/usr/bin/env node
/**
 * Generate `suku create` templates from the examples.
 *
 * The templates are not written by hand. The examples are built, typed,
 * linted and tested on every commit; a hand-maintained copy of one
 * would drift from it silently, and the first person to notice would be
 * someone whose scaffolded project does not compile.
 *
 * So the examples are the source, and this script produces the
 * templates from them. `--check` verifies the committed output still
 * matches, which is what CI runs.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "packages", "cli", "templates");

/** The placeholder `suku create` replaces with the project's name. */
const NAME_TOKEN = "__SUKU_APP_NAME__";

/**
 * Directories never copied into a template.
 *
 * `.venv` is here because the first run of this script swept 3,605
 * files out of the Python example's virtual environment into the
 * published package.
 */
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  ".turbo",
  "tests",
  "__pycache__",
  ".venv",
  "venv",
  ".pytest_cache",
  ".mypy_cache",
  // A scaffolded project gets no server at all. A Suku build is a
  // directory and a manifest; which language registers it is the user's
  // decision, and docs/serving.md is how. See reference/server for a
  // worked TypeScript one.
  "server",
  "server-python",
]);

/** Files never copied, wherever they appear. */
const SKIP_FILES = new Set([".DS_Store"]);

/** Dependencies only the repository's own tests need. */
const TEST_ONLY = new Set(["@modelcontextprotocol/client", "tsx"]);

/*
 * Order is the order the picker lists them in: simplest first, so the list
 * reads as a ramp. The default is marked, not inferred from position, because
 * the two answer different questions — "what should someone read first" and
 * "what should they get when they say nothing".
 */
const TEMPLATES = [
  {
    name: "basic",
    from: "examples/basic",
    summary: "One tool, one UI, and its fixtures.",
    description:
      "The smallest complete MCP App: a single tool whose result renders " +
      "as a UI, with fixtures to develop it against.",
  },
  {
    name: "mock-only",
    from: "examples/mock-only",
    summary: "Four UIs and every awkward state. For frontend work.",
    description:
      "Built for the states that are easy to forget: every screen ships " +
      "scenarios for empty, loading, failing and degraded-host.",
  },
  {
    name: "multi-tool",
    from: "examples/multi-tool",
    default: true,
    summary: "Four tools, four independent UIs, one build.",
    description:
      "The multi-entry architecture: each tool builds into its own " +
      "directory, with its own resource URI, and can be served alone.",
  },
  {
    name: "dashboard",
    from: "examples/dashboard",
    summary: "Metrics, tables, filters, and every loading and error state.",
    description:
      "A realistic application: shared components across three entries, " +
      "filtering done both in the UI and on the server.",
  },
];

function walk(dir, base = dir, found = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (SKIP_DIRS.has(entry)) continue;
      walk(full, base, found);
    } else if (!SKIP_FILES.has(entry)) {
      found.push(relative(base, full));
    }
  }
  return found;
}

/** The version range a scaffolded project should depend on. */
function sukuRange() {
  const pkg = JSON.parse(readFileSync(join(ROOT, "packages", "vite", "package.json"), "utf8"));
  return `^${pkg.version}`;
}


/** Scripts that drive files a template does not carry. */
const DROPPED_SCRIPTS = new Set(["server", "server:python"]);

/**
 * Give every template the same commands.
 *
 * An example may build through its own script to show the programmatic
 * API — examples/multi-tool does — but a template should not. Somebody
 * scaffolding one expects `pnpm dev` to work, and that example had no
 * dev script at all.
 *
 * `build` is preserved when the example already drives the CLI, because
 * mock-only deliberately omits `--validate`: a mock bundle cannot pass
 * production validation, and §15.3 says the build must refuse it.
 */
function normalizeScripts(scripts) {
  const out = {};
  for (const [name, command] of Object.entries(scripts ?? {})) {
    if (DROPPED_SCRIPTS.has(name)) continue;
    // A build that runs a file templates do not carry.
    if (name === "build" && !command.includes("suku build")) continue;
    out[name] = command;
  }

  out.dev ??= "suku dev";
  out.build ??= "suku build --validate";
  out.preview ??= "suku preview";

  // A stable order, so every scaffolded package.json reads the same.
  const first = ["dev", "build", "preview", "typecheck"];
  const ordered = {};
  for (const name of first) if (name in out) ordered[name] = out[name];
  for (const name of Object.keys(out).sort()) ordered[name] ??= out[name];
  return ordered;
}

function transformPackageJson(raw, range) {
  const pkg = JSON.parse(raw);
  const out = {
    name: NAME_TOKEN,
    version: "0.1.0",
    private: true,
    type: "module",
    scripts: normalizeScripts(pkg.scripts),
  };

  for (const field of ["dependencies", "devDependencies"]) {
    const deps = pkg[field];
    if (!deps) continue;
    const next = {};
    for (const [dep, version] of Object.entries(deps)) {
      if (TEST_ONLY.has(dep)) continue;
      // workspace:* only means something inside this repository.
      next[dep] = version === "workspace:*" ? range : version;
    }
    out[field] = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  }

  return `${JSON.stringify(out, null, 2)}\n`;
}

/**
 * Inline the shared compiler options.
 *
 * A template cannot extend `../../tsconfig.base.json`: outside this
 * repository that path does not exist.
 */
function transformTsconfig(raw) {
  const local = JSON.parse(raw);
  const base = JSON.parse(readFileSync(join(ROOT, "tsconfig.base.json"), "utf8"));

  const merged = { ...base.compilerOptions, ...local.compilerOptions };
  // Only meaningful for a package that emits; a project does not.
  for (const key of ["declaration", "declarationMap", "composite"]) delete merged[key];

  const out = { compilerOptions: merged };
  if (local.include) out.include = local.include.filter((p) => !p.startsWith("tests"));
  if (local.exclude) out.exclude = local.exclude;

  return `${JSON.stringify(out, null, 2)}\n`;
}

function readme(template) {
  return `# ${NAME_TOKEN}

${template.description}

\`\`\`bash
pnpm install
pnpm dev
\`\`\`

\`pnpm dev\` needs no MCP server and no host: the UI renders from the
fixtures in \`src/mocks\`, and an inspector lets you switch scenarios,
edit host context and replay tool calls.

## Layout

\`\`\`text
src/tools/<tool>/index.tsx   one directory per tool, one UI each
src/mocks/index.ts           fixtures you develop against
src/types.ts                 the tool contract, typed once
suku.config.ts               build configuration
\`\`\`

## Commands

\`\`\`bash
pnpm dev                 # dev server, fixtures, inspector
pnpm build               # one directory per tool, then validate
pnpm preview             # serve the build as a host would see it
npx suku entries         # entries, URIs, fixture coverage
npx suku mock check      # fixtures with no caller, calls with no fixture
npx suku mock status     # resolved settings, and where each came from
\`\`\`

## Two things worth knowing

**The host already called the tool.** Your UI opens *because* a tool ran,
and its result arrives with it — read \`useToolInvocation()\`. Calling the
same tool again on mount is a redundant round trip and the most common
mistake.

**Fixtures are committed source.** Never put real credentials, tokens or
customer data in \`src/mocks\`.

Generated by \`suku create --template ${template.name}\`.
Documentation: https://github.com/code4mk/mcp-apps-suku
`;
}

function build(check) {
  const range = sukuRange();
  const staged = new Map();

  for (const template of TEMPLATES) {
    const source = join(ROOT, template.from);
    if (!existsSync(source)) throw new Error(`No such example: ${template.from}`);

    for (const file of walk(source)) {
      const raw = readFileSync(join(source, file), "utf8");
      let name = file;
      let content = raw;

      // The example's own build driver; templates use the CLI.
      if (file.startsWith("scripts/")) continue;
      if (file === "package.json") content = transformPackageJson(raw, range);
      else if (file === "tsconfig.json") content = transformTsconfig(raw);
      else if (file === "README.md") content = readme(template);
      else if (file === ".gitignore") {
        // npm excludes a file called .gitignore from a published
        // tarball, so it ships under a name npm will carry and
        // `suku create` renames it back.
        name = "gitignore";
      }

      staged.set(join(template.name, name), content);
    }

    // Every template gets one, whether or not its example had one.
    if (!staged.has(join(template.name, "gitignore"))) {
      staged.set(join(template.name, "gitignore"), "node_modules/\ndist/\n.env\n.env.*\n!.env.example\n");
    }
  }

  const manifest = {
    templates: TEMPLATES.map(({ name, summary, description, default: isDefault }) => ({
      name,
      summary,
      description,
      ...(isDefault === true ? { default: true } : {}),
    })),
  };
  staged.set("templates.json", `${JSON.stringify(manifest, null, 2)}\n`);

  if (check) {
    const problems = [];
    for (const [file, content] of staged) {
      const path = join(OUT, file);
      if (!existsSync(path)) problems.push(`missing: ${file}`);
      else if (readFileSync(path, "utf8") !== content) problems.push(`stale:   ${file}`);
    }
    const expected = new Set(staged.keys());
    if (existsSync(OUT)) {
      for (const file of walk(OUT)) {
        if (!expected.has(file)) problems.push(`extra:   ${file}`);
      }
    }
    if (problems.length > 0) {
      console.error("Templates are out of date with the examples:\n");
      for (const problem of problems) console.error(`  ${problem}`);
      console.error("\nRun `pnpm templates:build` and commit the result.");
      process.exitCode = 1;
      return;
    }
    console.log(`Templates match the examples (${staged.size} files).`);
    return;
  }

  rmSync(OUT, { recursive: true, force: true });
  for (const [file, content] of staged) {
    const path = join(OUT, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  console.log(`Wrote ${staged.size} files to ${relative(ROOT, OUT)}.`);
}

build(process.argv.includes("--check"));
