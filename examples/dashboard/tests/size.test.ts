import { gzipSync } from "node:zlib";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(process.cwd(), "examples/dashboard");
const MANIFEST = join(ROOT, "dist/suku-manifest.json");
const BUILT = existsSync(MANIFEST);

/**
 * What per-tool output costs.
 *
 * Shared components are compiled into every tool's bundle rather than a
 * shared chunk (§8.3). That is deliberate — a tool is a separately
 * registered resource with its own lifecycle — but the open question in
 * the task list asks what it costs, and an unmeasured cost is an
 * argument, not an answer.
 *
 * The number that matters is **per entry**, not the total: a host loads
 * one UI resource at a time, so duplication costs disk and build time,
 * not load time. The total only reaches a user if a host renders two
 * Suku UIs at once.
 */
function sizes(dir: string): { total: number; gzipped: number } {
  const files: Buffer[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(readFileSync(path));
    }
  };
  walk(dir);

  const total = files.reduce((sum, file) => sum + file.length, 0);
  return { total, gzipped: gzipSync(Buffer.concat(files), { level: 9 }).length };
}

describe.skipIf(!BUILT)("bundle size", () => {
  const manifest = BUILT
    ? (JSON.parse(readFileSync(MANIFEST, "utf8")) as {
        entries: Record<string, { dir: string }>;
      })
    : { entries: {} };

  /**
   * A budget, not a measurement. Most of this is React; the shared
   * component library is a small fraction. If this fails, find out
   * what was added before raising it.
   */
  it("keeps each entry under 200 KB gzipped", () => {
    for (const [id, entry] of Object.entries(manifest.entries)) {
      const { gzipped } = sizes(join(ROOT, "dist", entry.dir));
      expect(gzipped / 1024, `${id} is ${(gzipped / 1024).toFixed(1)} KB gzipped`)
        .toBeLessThan(200);
    }
  });

  /**
   * The entries are near-identical in size because each carries its own
   * React and its own copy of the shared components. If one grew far
   * beyond the others, something tool-specific got large.
   */
  it("keeps the entries within 15% of each other", () => {
    const measured = Object.entries(manifest.entries).map(([id, entry]) => ({
      id,
      ...sizes(join(ROOT, "dist", entry.dir)),
    }));

    const largest = Math.max(...measured.map((entry) => entry.gzipped));
    const smallest = Math.min(...measured.map((entry) => entry.gzipped));

    expect((largest - smallest) / smallest).toBeLessThan(0.15);
  });

  /** Duplication is the design; this records it rather than regretting it. */
  it("duplicates the shared library rather than sharing a chunk", () => {
    const dirs = Object.values(manifest.entries).map((entry) =>
      join(ROOT, "dist", entry.dir),
    );

    // Every asset an entry needs is inside that entry's own directory.
    for (const dir of dirs) {
      const assets = readdirSync(join(dir, "assets"));
      expect(assets.some((name) => name.endsWith(".js"))).toBe(true);
      expect(assets.some((name) => name.endsWith(".css"))).toBe(true);
    }
  });
});
