import { expect, test, type Page } from "@playwright/test";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { build, buildPlainVite, cleanup, outputDir, serveStatic } from "./helpers.js";

test.afterAll(cleanup);

function pageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** The claim every structural test in this repo stands in for. */
test.describe("a built entry", () => {
  test("renders in a real browser", async ({ page }) => {
    const outDir = await build();
    const site = await serveStatic(outDir);
    const errors = pageErrors(page);

    try {
      await page.goto(`${site.origin}/apps/projects/index.html`);
      await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
      expect(errors).toEqual([]);
    } finally {
      await site.close();
    }
  });

  test("applies the stylesheet the build emitted", async ({ page }) => {
    const outDir = await build();
    const site = await serveStatic(outDir);

    try {
      await page.goto(`${site.origin}/apps/projects/index.html`);
      const padding = await page
        .locator(".card")
        .evaluate((node) => getComputedStyle(node).padding);
      expect(padding).toBe("8px");
    } finally {
      await site.close();
    }
  });

  test("renders every entry", async ({ page }) => {
    const outDir = await build();
    const site = await serveStatic(outDir);

    try {
      for (const id of ["projects", "analytics", "tickets"]) {
        await page.goto(`${site.origin}/apps/${id}/index.html`);
        await expect(page.locator("#root")).toHaveAttribute("data-entry", id);
      }
    } finally {
      await site.close();
    }
  });

  /**
   * The guarantee the per-tool design exists for, checked in a browser
   * rather than by reading paths out of the HTML.
   */
  test("still renders with every sibling directory deleted", async ({ page }) => {
    const outDir = await build();
    const alone = mkdtempSync(join(tmpdir(), "suku-alone-"));

    cpSync(join(outDir, "apps/projects"), join(alone, "projects"), { recursive: true });
    rmSync(outDir, { recursive: true, force: true });

    const site = await serveStatic(alone);
    try {
      await page.goto(`${site.origin}/projects/index.html`);
      await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
    } finally {
      await site.close();
      rmSync(alone, { recursive: true, force: true });
    }
  });
});

test.describe("Strategy B — a self-contained document", () => {
  test("renders with no network requests at all", async ({ page }) => {
    const outDir = await build({ build: { format: "singlefile" } });
    const requests: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("file://")) requests.push(request.url());
    });

    await page.goto(`file://${join(outDir, "apps/projects/index.html")}`);

    await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
    expect(requests).toEqual([]);
  });

  /**
   * Many hosts render a UI resource through srcdoc, where a relative
   * path has no base to resolve against. A self-contained document is
   * what makes that work.
   */
  test("renders inside a srcdoc iframe", async ({ page }) => {
    const outDir = await build({ build: { format: "singlefile" } });
    const html = readFileSync(join(outDir, "apps/projects/index.html"), "utf8");

    await page.setContent("<!DOCTYPE html><html><body></body></html>");
    await page.evaluate((document_) => {
      const frame = window.document.createElement("iframe");
      frame.id = "ui";
      frame.srcdoc = document_;
      window.document.body.appendChild(frame);
    }, html);

    const frame = page.frameLocator("#ui");
    await expect(frame.locator("#root")).toHaveAttribute("data-entry", "projects");
    await expect(frame.locator(".card")).toHaveText("projects");
  });

  /**
   * Why serve-time inlining is the default, demonstrated rather than
   * asserted: a browser refuses a module script fetched from a file://
   * origin, so a multi-file build cannot simply be opened from disk.
   * An inlined document has nothing to fetch, so it works anywhere.
   */
  test("works from a file:// origin where a multi-file build cannot", async ({ page }) => {
    const multi = await build();
    await page.goto(`file://${join(multi, "apps/projects/index.html")}`);
    await expect(page.locator("#root")).not.toHaveAttribute("data-entry", "projects");

    const single = await build({ build: { format: "singlefile" } });
    await page.goto(`file://${join(single, "apps/projects/index.html")}`);
    await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
  });
});

test.describe("Strategy A — assets over HTTP", () => {
  /** The origin must be known before the build, so the directory comes first. */
  async function remoteBuild(options: { corrupt?: string } = {}) {
    const outDir = outputDir();
    const probe = await serveStatic(outDir, options);
    await build({ build: { assetBaseUrl: `${probe.origin}/apps/` } }, outDir);
    return { outDir, site: probe, origin: probe.origin };
  }

  test("loads its assets from the configured origin", async ({ page }) => {
    const { site, origin } = await remoteBuild();
    const loaded: string[] = [];
    page.on("response", (response) => loaded.push(response.url()));

    try {
      await page.goto(`${origin}/apps/projects/index.html`);
      await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
      expect(loaded.some((url) => url.includes("/projects/assets/"))).toBe(true);
      await expect(page.locator("#suku-asset-error")).toHaveCount(0);
    } finally {
      await site.close();
    }
  });

  test("emits an integrity attribute the browser accepts for untouched bytes", async ({
    page,
  }) => {
    const { outDir, site, origin } = await remoteBuild();
    const html = readFileSync(join(outDir, "apps/projects/index.html"), "utf8");

    expect(html).toContain('crossorigin="anonymous"');
    expect(html).toMatch(/integrity="sha384-/);

    try {
      await page.goto(`${origin}/apps/projects/index.html`);
      await expect(page.locator("#root")).toHaveAttribute("data-entry", "projects");
    } finally {
      await site.close();
    }
  });

  /**
   * The failure 8.4 warns about: without a guard this is a blank frame
   * and an empty console, which is the hardest kind of bug to report.
   */
  test("says so on the page when the origin is unreachable", async ({ page }) => {
    const { outDir, site, origin } = await remoteBuild();
    await site.close(); // Nothing answers at the asset origin now.

    const host = await serveStatic(outDir);
    try {
      await page.goto(`${host.origin}/apps/projects/index.html`);
      const alert = page.locator("#suku-asset-error");

      await expect(alert).toBeVisible();
      await expect(alert).toContainText("could not load an asset");
      await expect(alert).toContainText(origin);
    } finally {
      await host.close();
    }
  });

  /** An integrity mismatch must surface, not leave a blank frame. */
  test("surfaces an integrity mismatch", async ({ page }) => {
    const outDir = outputDir();
    const probe = await serveStatic(outDir);
    const origin = probe.origin;
    await build({ build: { assetBaseUrl: `${origin}/apps/` } }, outDir);
    await probe.close();

    // Same URLs, different bytes: what a tampered CDN looks like.
    const tampered = await serveStatic(outDir, { corrupt: ".js" });
    try {
      await page.goto(`${tampered.origin}/apps/projects/index.html`);
      await expect(page.locator("#suku-asset-error")).toBeVisible();
    } finally {
      await tampered.close();
    }
  });
});

test.describe("plain Vite, no Suku plugin", () => {
  /**
   * Proves the React layer is usable in an existing Vite app.
   *
   * Every other build test here goes through the Suku plugin, so if the
   * runtime quietly depended on the generated `virtual:suku/runtime`
   * module, nothing else would notice — and a consumer adding Suku to
   * an app they already have would be the one to find out.
   */
  test("renders from fixtures with a hand-written index.html", async ({ page }) => {
    const dir = await buildPlainVite();
    const server = await serveStatic(dir);

    try {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });

      // serveStatic maps no directory to an index, as a host does not.
      await page.goto(`${server.origin}/index.html`);

      await expect(page.getByTestId("tool"), errors.join("\n")).toHaveText(
        "get_projects",
      );
      await expect(page.getByTestId("list")).toContainText("Atlas");

      // And a tool call works, so it is not just the invocation.
      await page.getByRole("button", { name: "Refresh" }).click();
      await expect(page.getByTestId("list")).toContainText("Refreshed");
    } finally {
      await server.close();
    }
  });
});
