import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { documentFor, loadManifest } from "../src/index.js";
import { entryIds } from "../src/resource.js";

const EXAMPLE = resolve(process.cwd(), "examples/multi-tool");
const BUILT = existsSync(resolve(EXAMPLE, "dist/suku-manifest.json"));

/**
 * The interpreter to compare against.
 *
 * A local checkout keeps a virtualenv beside the example; CI installs
 * into the runner's own Python. Preferring the venv keeps a developer's
 * pinned versions in play, and the PATH fallback is what lets this run
 * in CI at all.
 */
function findPython(): string | null {
  const venv = resolve(EXAMPLE, "server-python/.venv/bin/python");
  if (existsSync(venv)) return venv;

  for (const candidate of ["python3", "python"]) {
    try {
      execFileSync(candidate, ["-c", "import fastmcp"], { stdio: "ignore" });
      return candidate;
    } catch {
      // Not this one, or fastmcp is not installed for it.
    }
  }
  return null;
}

const PYTHON = findPython();
const HAVE_PYTHON = PYTHON !== null;

/**
 * In CI a skip is indistinguishable from a pass, and this is the only
 * test that holds the two helpers to byte equality. If the environment
 * is supposed to provide the prerequisites and does not, that is a
 * failure, not a reason to quietly check nothing.
 *
 * Gated on its own variable rather than on `CI`, because the workflow
 * runs the whole suite once before it has built the example or
 * installed Python, and again afterwards. Keyed on `CI` this guard
 * fired in the first run and failed the build for prerequisites that
 * step never promised. The dedicated variable is set only by the step
 * that does promise them.
 */
describe.runIf(process.env["SUKU_CROSSLANG"])("cross-language prerequisites", () => {
  it("has the example built and a Python with fastmcp", () => {
    expect(BUILT, "examples/multi-tool/dist — run the example build first").toBe(true);
    expect(HAVE_PYTHON, "no python with fastmcp on PATH").toBe(true);
  });
});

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
    const out = execFileSync(PYTHON!, ["-c", script], { cwd: EXAMPLE, encoding: "utf8" });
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
