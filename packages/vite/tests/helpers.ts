import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildSuku, type BuildOptions, type BuildResult } from "../src/build.js";
import type { SukuConfig } from "../src/config.js";

const here = fileURLToPath(new URL(".", import.meta.url));
export const FIXTURE = resolve(here, "fixture");
export const FIXTURE_SECRET = "fixture-only-marker-do-not-ship";
export const DB_SECRET = "supersecretpassword";

const temporary: string[] = [];

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "suku-build-"));
  temporary.push(dir);
  return dir;
}

/**
 * A private copy of the fixture project.
 *
 * Builds write a .env and some tests edit sources, so a shared fixture
 * makes test files interfere when Vitest runs them in parallel. The copy
 * stays under the package so Node still resolves the workspace packages
 * by walking up to packages/vite/node_modules.
 */
export function copyFixture(): string {
  const scratch = join(FIXTURE, "..", ".tmp");
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, "project-"));
  temporary.push(dir);
  cpSync(FIXTURE, dir, { recursive: true });
  return dir;
}

export function cleanupTemp(): void {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/**
 * A .env holding a credential-shaped value, written at test time rather
 * than committed. Committing a file named .env with a realistic secret
 * is the habit the spec warns against, even when the value is fake.
 */
export function writeEnv(root: string = FIXTURE): string {
  const path = join(root, ".env");
  writeFileSync(
    path,
    `SUKU_MOCK=false\nSUKU_SCENARIO=default\nDATABASE_URL=postgres://u:${DB_SECRET}@localhost/db\n`,
  );
  return path;
}

export function removeEnv(root: string = FIXTURE): void {
  rmSync(join(root, ".env"), { force: true });
}

export async function buildFixture(
  config: Partial<SukuConfig> = {},
  options: Partial<BuildOptions> & { root?: string } = {},
): Promise<BuildResult & { outDir: string; root: string }> {
  const outDir = tempDir();
  // Every build gets its own project copy unless a test supplies one,
  // so a test that edits a source cannot disturb another test file.
  const root = options.root ?? copyFixture();
  writeEnv(root);

  const result = await buildSuku({
    logger: () => undefined,
    ...options,
    root,
    config: {
      name: "fixture-app",
      ...config,
      build: { outDir, ...config.build },
    },
  });
  return { ...result, outDir, root };
}

export function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export function read(...parts: string[]): string {
  return readFileSync(join(...parts), "utf8");
}

export function allText(outDir: string): string {
  return walk(outDir)
    .filter((f) => /\.(js|css|html|json)$/.test(f))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
}
