import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";

import { DEV_PREFIX, startDevServer, type DevServer } from "../src/dev.js";
import { cleanupTemp, copyFixture } from "./helpers.js";

const open: DevServer[] = [];

interface DevCase {
  root?: string;
  mock?: boolean;
  scenario?: string;
}

async function dev(options: DevCase = {}): Promise<DevServer> {
  const server = await startDevServer({
    config: { name: "fixture-app" },
    root: options.root ?? copyFixture(),
    // Port 0 lets the OS pick, so parallel test files cannot collide.
    port: 0,
    ...(options.mock === undefined ? {} : { mock: options.mock }),
    ...(options.scenario === undefined ? {} : { scenario: options.scenario }),
  });
  open.push(server);
  return server;
}

afterEach(async () => {
  for (const server of open.splice(0)) await server.close();
});
afterAll(cleanupTemp);

async function get(url: string): Promise<{ status: number; body: string }> {
  const response = await fetch(url);
  return { status: response.status, body: await response.text() };
}

describe("dev server", () => {
  it("serves a preview route for every entry", async () => {
    const server = await dev();
    expect(Object.keys(server.urls).sort()).toEqual([
      "analytics",
      "projects",
      "tickets",
    ]);

    for (const [id, url] of Object.entries(server.urls)) {
      const { status, body } = await get(url);
      expect(status, id).toBe(200);
      expect(body, id).toContain('<div id="root">');
      expect(body, id).toContain(`<title>${id}</title>`);
    }
  }, 60_000);

  /** Served through Vite, or hot reload silently would not work. */
  it("passes the generated document through Vite's transforms", async () => {
    const server = await dev();
    const { body } = await get(server.urls["projects"]!);
    expect(body).toContain("/@vite/client");
  }, 60_000);

  it("lists the entries at the root", async () => {
    const server = await dev();
    const base = server.urls["projects"]!.split(DEV_PREFIX)[0]!;
    const { status, body } = await get(base);

    expect(status).toBe(200);
    expect(body).toContain("fixture-app");
    for (const id of ["projects", "analytics", "tickets"]) {
      expect(body).toContain(`${DEV_PREFIX}${id}`);
    }
  }, 60_000);

  /** A typo in a route should say what the entries are, not 404 blankly. */
  it("names the known entries on an unknown route", async () => {
    const server = await dev();
    const base = server.urls["projects"]!.split(DEV_PREFIX)[0]!;
    const { status, body } = await get(`${base}${DEV_PREFIX}nope`);

    expect(status).toBe(404);
    expect(body).toContain("nope");
    expect(body).toContain("projects");
  }, 60_000);

  it("mocks by default in dev", async () => {
    const server = await dev();
    expect(server.settings.enabled).toBe(true);
    expect(server.settings.sources.enabled).toBe("default");
  }, 60_000);

  it("takes --no-mock above everything else", async () => {
    const server = await dev({ mock: false });
    expect(server.settings.enabled).toBe(false);
    expect(server.settings.sources.enabled).toBe("cli");
  }, 60_000);

  it("reads SUKU_MOCK from a .env file", async () => {
    const root = copyFixture();
    writeFileSync(join(root, ".env"), "SUKU_MOCK=false\n");

    const server = await dev({ root });
    expect(server.settings.enabled).toBe(false);
    expect(server.settings.sources.enabled).toBe("env");
  }, 60_000);

  it("takes a scenario from the CLI", async () => {
    const server = await dev({ scenario: "empty" });
    expect(server.settings.scenario).toBe("empty");
  }, 60_000);
});

describe("startup banner", () => {
  /** A silently-on mock is a bad debugging hour. */
  it("names the transport and where the decision came from", async () => {
    const server = await dev({ mock: false });
    expect(server.banner).toContain("Transport: bridge (--no-mock)");
  }, 60_000);

  it("lists every entry with its URL", async () => {
    const server = await dev();
    for (const [id, url] of Object.entries(server.urls)) {
      expect(server.banner).toContain(id);
      expect(server.banner).toContain(url);
    }
  }, 60_000);

  it("explains how to turn mocking off", async () => {
    const server = await dev();
    expect(server.banner).toContain("?scenario=");
    expect(server.banner).toContain("SUKU_MOCK=false");
  }, 60_000);

  it("says nothing about scenarios when mocking is off", async () => {
    const server = await dev({ mock: false });
    expect(server.banner).not.toContain("?scenario=");
    expect(server.banner).toContain("Mocking is off");
  }, 60_000);
});

describe("scenario discovery", () => {
  it("lists the scenarios the fixtures declare", async () => {
    const server = await dev();
    expect(server.scenarios).toContain("empty");
    expect(server.banner).toMatch(/Scenarios: .*empty/);
  }, 60_000);

  /** A broken fixture must not make the dev server unreachable. */
  it("starts anyway when a fixture module throws", async () => {
    const root = copyFixture();
    writeFileSync(
      join(root, "src/mocks/index.ts"),
      `throw new Error("fixture is broken");\n`,
    );

    const server = await dev({ root });
    expect(server.scenarios).toEqual([]);

    const { status } = await get(server.urls["projects"]!);
    expect(status).toBe(200);
  }, 60_000);

  it("reports none when mocking is off", async () => {
    const server = await dev({ mock: false });
    expect(server.scenarios).toEqual([]);
    expect(server.banner).not.toContain("Scenarios:");
  }, 60_000);
});
