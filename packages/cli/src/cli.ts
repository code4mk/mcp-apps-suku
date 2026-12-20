import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { createProject, listTemplates, nextSteps } from "./create.js";
import { SukuCliError } from "./errors.js";

/** Commands this package answers itself, before a project exists. */
const OWN = new Set(["create", "help", "version"]);

/** Commands that belong to the project's own build system. */
const DELEGATED = new Set(["dev", "build", "preview", "entries", "mock"]);

const BUILD_PACKAGE = "@code4mk-dev/mcp-suku-vite";

const USAGE = `
suku — build MCP Apps

  suku create <dir> [--template <name>] [--name <pkg>] [--force]
  suku create --list

  suku dev [--mock|--no-mock] [--scenario <name>] [--port <n>]
  suku build [--validate]
  suku preview [--port <n>]
  suku entries
  suku mock check
  suku mock status

The commands below "create" run the build system installed in the
project, so the CLI version never decides how a project builds.

Flags:
  --template <name>     Template for create (default: basic)
  --name <pkg>          Package name (default: the directory name)
  --list                List the templates create can use
  --force               Let create write into a non-empty directory
  --root <dir>          Project directory (default: the working directory)
  --version             Print the CLI version
`;

export interface ParsedArgs {
  readonly command: string;
  readonly sub: string | undefined;
  readonly flags: Readonly<Record<string, string | boolean>>;
}

export function parseArgs(argv: readonly string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!;
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }

    const key = token.slice(2);
    const next = argv[index + 1];
    // A flag followed by a non-flag token takes it as its value.
    if (next !== undefined && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
    } else {
      flags[key] = true;
    }
  }

  return { command: positional[0] ?? "help", sub: positional[1], flags };
}

function createCommand(target: string | undefined, flags: ParsedArgs["flags"]): number {
  if (flags["list"] === true || target === "list") {
    const templates = listTemplates();
    console.log("\nTemplates:\n");
    const width = Math.max(...templates.map((entry) => entry.name.length));
    for (const entry of templates) {
      console.log(`  ${entry.name.padEnd(width)}  ${entry.summary}`);
    }
    console.log("\n  suku create my-app --template <name>\n");
    return 0;
  }

  if (target === undefined || target === "") {
    console.error(
      "\nsuku create needs a directory.\n\n" +
        "  suku create my-app\n" +
        "  suku create my-app --template dashboard\n" +
        "  suku create --list\n",
    );
    return 1;
  }

  const result = createProject({
    target,
    template: typeof flags["template"] === "string" ? flags["template"] : undefined,
    name: typeof flags["name"] === "string" ? flags["name"] : undefined,
    force: flags["force"] === true,
  });

  console.log(nextSteps(result, process.cwd()));
  return 0;
}

/**
 * Hand a command to the build system installed in the project.
 *
 * Resolved from the project directory, never from this package. A
 * globally installed CLI that carried its own copy of the build system
 * would decide how every project on the machine builds, and upgrading
 * the CLI would silently change the output of projects that pinned a
 * version on purpose. The CLI is a launcher; the project owns its
 * build.
 */
async function delegate(command: string, root: string, argv: readonly string[]): Promise<number> {
  const require = createRequire(pathToFileURL(resolve(root, "package.json")));

  let entry: string;
  try {
    entry = require.resolve(`${BUILD_PACKAGE}/cli`);
  } catch {
    throw new SukuCliError(
      `"suku ${command}" needs ${BUILD_PACKAGE}, which is not installed in ${root}.\n\n` +
        `  pnpm add -D ${BUILD_PACKAGE}\n\n` +
        `Or run \`suku create\` to start a project that already has it.`,
    );
  }

  const module = (await import(pathToFileURL(entry).href)) as {
    run?: (argv: readonly string[]) => Promise<number>;
  };

  if (typeof module.run !== "function") {
    throw new SukuCliError(
      `The ${BUILD_PACKAGE} installed in ${root} does not expose a run() ` +
        `function. It may be too old for this CLI.`,
    );
  }

  return await module.run(argv);
}

function version(): string {
  const require = createRequire(import.meta.url);
  const pkg = require("../package.json") as { version: string };
  return pkg.version;
}

export async function run(argv: readonly string[]): Promise<number> {
  const { command, sub, flags } = parseArgs(argv);

  if (flags["version"] === true || command === "version") {
    console.log(version());
    return 0;
  }

  if (command === "help" || (flags["help"] === true && !DELEGATED.has(command))) {
    console.log(USAGE.trim());
    return 0;
  }

  try {
    if (command === "create") return createCommand(sub, flags);

    if (DELEGATED.has(command)) {
      const root = resolve(typeof flags["root"] === "string" ? flags["root"] : process.cwd());
      return await delegate(command, root, argv);
    }

    console.error(`Unknown command "${command}".\n${USAGE}`);
    return 1;
  } catch (error) {
    if (error instanceof SukuCliError) {
      // Expected failures: the message is the whole point, so no stack.
      console.error(`\n${error.message}\n`);
      return 1;
    }
    throw error;
  }
}

export async function main(): Promise<void> {
  process.exitCode = await run(process.argv.slice(2));
}

export { OWN, DELEGATED, USAGE };
