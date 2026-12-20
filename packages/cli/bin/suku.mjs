#!/usr/bin/env node
/**
 * The `suku` command.
 *
 * Committed, while `dist/` is not. pnpm creates a bin shim during
 * install and silently skips it when the target does not exist, so a
 * bin pointing straight at `dist/cli.js` leaves a fresh clone with no
 * `suku` on PATH at all. See packages/vite/bin/suku.mjs, where that
 * exact bug was found.
 */

const target = new URL("../dist/cli.js", import.meta.url);

function fail(error) {
  console.error(error);
  process.exitCode = 1;
}

// No top-level await: this module stays evaluating until the command
// finishes, and a command may load the project's config, which imports
// a Suku package. That re-entry deadlocks rather than erroring.
import(target.href).then((cli) => {
  // `main` is called here rather than by cli.js's own entry guard,
  // which would compare import.meta.url against process.argv[1] — and
  // argv[1] is this launcher.
  cli.main().catch(fail);
}, (error) => {
  if (error && error.code === "ERR_MODULE_NOT_FOUND") {
    console.error(
      "suku: this package has not been built.\n" +
        "Run `pnpm build` at the root of the repository first.",
    );
    process.exitCode = 1;
    return;
  }
  fail(error);
});
