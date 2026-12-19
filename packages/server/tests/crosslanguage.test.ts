import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { documentFor, loadManifest } from "../src/index.js";
import { entryIds } from "../src/resource.js";

const EXAMPLE = resolve(process.cwd(), "examples/multi-tool");
const PYTHON = resolve(EXAMPLE, "server-python/.venv/bin/python");
const BUILT = existsSync(resolve(EXAMPLE, "dist/suku-manifest.json"));
const HAVE_PYTHON = existsSync(PYTHON);

/**
 * The two inlining helpers must agree.
 *
 * Spec 18.3 requires the same behaviour in both languages, and the
 * escaping rules are where they would quietly diverge: a difference
 * shows up as a blank page in one ecosystem and not the other. Hashing
 * the output of both over a real build is the cheapest honest check.
 */
describe.skipIf(!BUILT || !HAVE_PYTHON)("TypeScript and Python helpers agree", () => {
  function pythonHashes(): Record<string, string> {
    const script = `
import hashlib, json, sys
sys.path.insert(0, "server-python")
from suku_server import load_manifest, document_for
m = load_manifest("dist")
print(json.dumps({
    e: hashlib.sha256(document_for(m, e).encode()).hexdigest()
    for e in sorted(m.entries)
}))
`;
    const out = execFileSync(PYTHON, ["-c", script], { cwd: EXAMPLE, encoding: "utf8" });
    return JSON.parse(out) as Record<string, string>;
  }

  it("produces byte-identical documents for every entry", () => {
    const loaded = loadManifest(resolve(EXAMPLE, "dist"));
    const fromPython = pythonHashes();

    const fromTypeScript = Object.fromEntries(
      entryIds(loaded).map((id) => [
        id,
        createHash("sha256").update(documentFor(loaded, id)).digest("hex"),
      ]),
    );

    expect(Object.keys(fromTypeScript).length).toBeGreaterThan(0);
    expect(fromTypeScript).toEqual(fromPython);
  }, 60_000);
});
