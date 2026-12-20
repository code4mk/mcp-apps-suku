#!/usr/bin/env node
/**
 * The `suku` command.
 *
 * This file is committed, and `dist/` is not. That is the whole point:
 * pnpm creates a package's bin shim during install, and **silently
 * skips it when the target file does not exist**. With `bin` pointing
 * straight at `dist/cli.js`, a fresh clone — where nothing is built yet
 * — got no `suku` on PATH, and every example's build failed with
 * "suku: not found". It worked on a machine that had built once before,
 * which is the worst way for a bug like this to behave.
 *
 * So the bin target is this launcher, which always exists, and the
 * build output is loaded at run time.
 */

const target = new URL("../dist/cli.js", import.meta.url);

function fail(error) {
  console.error(error);
  process.exitCode = 1;
}

// No top-level await: this module stays evaluating until the command
// finishes, and the command loads the project's config, which imports
// this package. That re-entry deadlocks rather than erroring.
import(target.href).then((cli) => {
  // `main` is called here rather than by cli.js's own entry guard,
  // which compares import.meta.url against process.argv[1] — and
  // argv[1] is this launcher, so the guard would never fire.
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
