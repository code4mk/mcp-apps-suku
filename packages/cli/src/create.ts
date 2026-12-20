import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { SukuCliError } from "./errors.js";

/** The placeholder the generator leaves for the project's name. */
const NAME_TOKEN = "__SUKU_APP_NAME__";

/** Files whose text has the project name substituted into it. */
const SUBSTITUTED = new Set(["package.json", "README.md", "suku.config.ts"]);

export interface TemplateInfo {
  readonly name: string;
  readonly summary: string;
  readonly description: string;
  /** True for the one `suku create` uses when no template is named. */
  readonly default?: boolean;
}

/**
 * The template used when nobody names one.
 *
 * Read from the manifest's `default` flag rather than taken from position,
 * so reordering the picker's list cannot silently change what a bare
 * `suku create` produces. The fallback keeps an older manifest working.
 */
export function defaultTemplate(templates: readonly TemplateInfo[]): TemplateInfo | undefined {
  return templates.find((entry) => entry.default === true) ?? templates[0];
}

export interface CreateOptions {
  /** Directory to create, absolute or relative to `cwd`. */
  readonly target: string;
  /** Template name; defaults to the one the manifest marks. */
  readonly template?: string | undefined;
  /** Project name; defaults to the target directory's name. */
  readonly name?: string | undefined;
  /** Write into a directory that already has files in it. */
  readonly force?: boolean | undefined;
  readonly cwd?: string | undefined;
}

export interface CreateResult {
  readonly directory: string;
  readonly name: string;
  readonly template: TemplateInfo;
  readonly files: readonly string[];
}

/**
 * Where the templates live.
 *
 * Resolved from this module rather than the working directory: the CLI
 * runs from the user's project, and the templates ship inside this
 * package.
 */
function templatesDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  // dist/create.js → ../templates, src/create.ts → ../templates.
  const candidate = resolve(here, "..", "templates");
  if (existsSync(candidate)) return candidate;
  throw new SukuCliError(
    `No templates found at ${candidate}. This package may not have been built: run \`pnpm build\`.`,
  );
}

export function listTemplates(): readonly TemplateInfo[] {
  const manifest = join(templatesDir(), "templates.json");
  if (!existsSync(manifest)) {
    throw new SukuCliError(`No templates.json in ${templatesDir()}.`);
  }
  const parsed = JSON.parse(readFileSync(manifest, "utf8")) as { templates: TemplateInfo[] };
  return parsed.templates;
}

/**
 * A project name npm will accept.
 *
 * `suku create ./My App` should not produce a package.json that no
 * package manager will install.
 */
export function normalizeName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._~-]+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "");
  return cleaned === "" ? "suku-app" : cleaned;
}

function walk(dir: string, base: string = dir, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, base, found);
    else found.push(relative(base, full));
  }
  return found;
}

/**
 * Scaffold a project from a template.
 *
 * Writes nothing until every check has passed: a half-written project
 * in a directory the user already had files in is worse than a refusal.
 */
/**
 * How many entries already sit in a target directory.
 *
 * Zero for a path that does not exist yet, which is the common case.
 * The CLI asks before writing into a directory that is not empty; this
 * is what it asks about, so the question and the refusal cannot
 * disagree about what "empty" means.
 */
export function occupancy(directory: string): number {
  if (!existsSync(directory)) return 0;
  if (!statSync(directory).isDirectory()) {
    throw new SukuCliError(`${directory} exists and is not a directory.`);
  }
  return readdirSync(directory).length;
}

export function createProject(options: CreateOptions): CreateResult {
  const templates = listTemplates();
  const wanted = options.template ?? defaultTemplate(templates)?.name;
  const template = templates.find((entry) => entry.name === wanted);

  if (!template) {
    const names = templates.map((entry) => entry.name).join(", ");
    throw new SukuCliError(`No template named "${wanted ?? ""}". Available: ${names}.`);
  }

  const cwd = options.cwd ?? process.cwd();
  const directory = resolve(cwd, options.target);
  const name = normalizeName(options.name ?? basename(directory));

  const occupied = occupancy(directory);
  if (occupied > 0 && options.force !== true) {
    throw new SukuCliError(
      `${directory} is not empty (${occupied} entries). ` +
        `Choose another directory, or pass --force to write into it anyway.`,
    );
  }

  const source = join(templatesDir(), template.name);
  const files = walk(source).sort();

  mkdirSync(directory, { recursive: true });

  for (const file of files) {
    // npm will not publish a file called .gitignore, so templates ship
    // it under a name npm carries and it is restored here.
    const destination = join(directory, file === "gitignore" ? ".gitignore" : file);
    mkdirSync(dirname(destination), { recursive: true });

    if (SUBSTITUTED.has(basename(file)) || file === "README.md") {
      const text = readFileSync(join(source, file), "utf8");
      writeFileSync(destination, text.split(NAME_TOKEN).join(name));
    } else {
      cpSync(join(source, file), destination);
    }
  }

  return {
    directory,
    name,
    template,
    files: files.map((file) => (file === "gitignore" ? ".gitignore" : file)),
  };
}

/** What to tell the user once the files are written. */
export function nextSteps(result: CreateResult, cwd: string): string {
  const where = relative(cwd, result.directory) || ".";
  const lines = [
    "",
    `  Created ${result.name} in ${where}`,
    `  Template: ${result.template.name} — ${result.template.summary}`,
    "",
    "  Next:",
    "",
    `    cd ${where}`,
    "    pnpm install",
    "    pnpm dev",
    "",
    "  `pnpm dev` needs no MCP server and no host: the UI renders from",
    "  the fixtures in src/mocks, with an inspector for scenarios.",
    "",
  ];
  return lines.join("\n");
}

/** Remove a directory this module created, when a later step fails. */
export function discard(directory: string): void {
  rmSync(directory, { recursive: true, force: true });
}

export { renameSync };
