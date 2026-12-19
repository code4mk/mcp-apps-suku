#!/usr/bin/env node
/**
 * Verify every package's declared entry points exist after a build.
 *
 * A tsconfig `rootDir` change once moved output from `dist/` to
 * `dist/src/` while `package.json` still pointed at `dist/index.js`.
 * Stale files hid it locally and the tests kept passing, because tests
 * import from `src`. Only a consumer would have found it. This closes
 * that gap.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function packageDirs() {
  const found = [];
  for (const group of ["packages/ui", "packages"]) {
    const base = join(root, group);
    if (!existsSync(base)) continue;
    for (const entry of readdirSync(base)) {
      const dir = join(base, entry);
      if (statSync(dir).isDirectory() && existsSync(join(dir, "package.json"))) {
        found.push(dir);
      }
    }
  }
  return found;
}

function entryPoints(pkg) {
  const paths = new Set();
  if (pkg.main) paths.add(pkg.main);
  if (pkg.types) paths.add(pkg.types);
  for (const value of Object.values(pkg.exports ?? {})) {
    if (typeof value === "string") paths.add(value);
    else for (const nested of Object.values(value ?? {})) paths.add(nested);
  }
  return [...paths].filter((p) => typeof p === "string" && p.startsWith("."));
}

let failures = 0;

for (const dir of packageDirs()) {
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (pkg.private) continue;

  for (const entry of entryPoints(pkg)) {
    const target = join(dir, entry);
    if (!existsSync(target)) {
      console.error(`✗ ${pkg.name}: "${entry}" is declared but missing.`);
      failures += 1;
    }
  }

  if (failures === 0) console.log(`✓ ${pkg.name}`);
}

if (failures > 0) {
  console.error(`\n${failures} missing entry point(s). Did a build output path change?`);
  process.exit(1);
}
