import { startDevServer, type DevServer } from "@code4mk-dev/mcp-suku-vite";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { build, cleanup } from "./helpers.js";

/**
 * The real example, not the test fixture: these assert what a developer
 * sees when they run `suku dev` on a project with fixtures and views.
 */
const EXAMPLE = resolve(process.cwd(), "examples/multi-tool");

let dev: DevServer;

test.beforeAll(async () => {
  const config = await import(`${EXAMPLE}/suku.config.ts`).catch(() => null);
  dev = await startDevServer({
    config: config?.default ?? { name: "project-management" },
    root: EXAMPLE,
    port: 0,
  });
});

test.afterAll(async () => {
  await dev?.close();
  cleanup();
});

function inspector(page: Page) {
  return page.locator("#suku-inspector");
}

test.describe("the dev server in a browser", () => {
  test("renders every entry route", async ({ page }) => {
    for (const [id, url] of Object.entries(dev.urls)) {
      await page.goto(url);
      await expect(page.locator("#root"), id).not.toBeEmpty();
    }
  });

  test("renders the projects tool with its fixture data", async ({ page }) => {
    await page.goto(dev.urls["projects"]!);
    await expect(page.getByText("Atlas", { exact: false }).first()).toBeVisible();
  });

  /**
   * Each entry gets the invocation that would have opened it. Without
   * per-route fixtures every preview but one showed an empty state.
   */
  test("opens each tool with its own invocation", async ({ page }) => {
    await page.goto(dev.urls["tickets"]!);
    await expect(page.locator("#root")).toContainText(/ticket/i);

    await page.goto(dev.urls["customers"]!);
    await expect(page.locator("#root")).toContainText(/customer/i);
  });

  test("applies a scenario from the query string", async ({ page }) => {
    await page.goto(`${dev.urls["projects"]!}?scenario=empty`);
    await expect(page.locator("#root")).toContainText(/no projects match/i);
  });

  test("lists every entry at the root", async ({ page }) => {
    const base = dev.urls["projects"]!.split("/__suku/")[0]!;
    await page.goto(base);

    for (const id of Object.keys(dev.urls)) {
      await expect(page.getByRole("link", { name: id })).toBeVisible();
    }
  });

  test("a root link opens the tool it names", async ({ page }) => {
    const base = dev.urls["projects"]!.split("/__suku/")[0]!;
    await page.goto(base);
    await page.getByRole("link", { name: "analytics" }).click();

    await expect(page).toHaveURL(/__suku\/analytics$/);
    await expect(page.locator("#root")).not.toBeEmpty();
  });
});

test.describe("the inspector", () => {
  test("mounts in dev, outside the application root", async ({ page }) => {
    await page.goto(dev.urls["projects"]!);
    await expect(inspector(page)).toBeAttached();
    // Strict Mode mounts twice; the panel must not stack.
    await expect(inspector(page)).toHaveCount(1);

    const insideApp = await page.evaluate(
      () => !!document.getElementById("root")?.querySelector("#suku-inspector"),
    );
    expect(insideApp).toBe(false);
  });

  test("starts collapsed and expands on click", async ({ page }) => {
    await page.goto(dev.urls["projects"]!);
    const toggle = inspector(page).locator(".toggle");

    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(inspector(page).locator(".body")).toBeVisible();
  });

  test("logs a call the UI makes", async ({ page }) => {
    await page.goto(dev.urls["analytics"]!);
    await inspector(page).locator(".toggle").click();
    await expect(inspector(page).getByText("Calls (0)")).toBeVisible();

    // The first data comes from the invocation; this is a follow-up call.
    await page.getByRole("button", { name: "Refresh" }).click();

    await expect(inspector(page).locator(".call").first()).toContainText(
      "get_analytics",
    );
    await expect(inspector(page).locator(".call").first()).toContainText(/\dms/);
  });

  test("replays a logged call", async ({ page }) => {
    await page.goto(dev.urls["analytics"]!);
    await inspector(page).locator(".toggle").click();
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(inspector(page).locator(".call")).toHaveCount(1);

    await inspector(page).locator(".replay").first().click();
    await expect(inspector(page).locator(".call")).toHaveCount(2);
  });

  test("switches scenario without a reload", async ({ page }) => {
    await page.goto(dev.urls["projects"]!);
    await expect(page.locator("#root")).toContainText("Atlas");

    await inspector(page).locator(".toggle").click();
    await inspector(page).locator("select").first().selectOption("empty");

    await expect(page.locator("#root")).toContainText(/no projects match/i);
  });

  test("switches the host theme", async ({ page }) => {
    await page.goto(dev.urls["projects"]!);
    await inspector(page).locator(".toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await inspector(page).locator(".field select").first().selectOption("dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  /** The reason the import sits only on the mock branch. */
  test("is absent from a production build, in the browser and in the bytes", async ({
    page,
  }) => {
    const outDir = await build();
    const html = readFileSync(join(outDir, "apps/projects/index.html"), "utf8");
    expect(html).not.toContain("suku-inspector");

    await page.goto(`file://${join(outDir, "apps/projects/index.html")}`);
    await expect(inspector(page)).toHaveCount(0);
  });
});
