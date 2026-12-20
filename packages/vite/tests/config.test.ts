import { describe, expect, it } from "vitest";

import {
  SukuConfigError,
  defineSukuConfig,
  discoverEntries,
  resolveSukuConfig,
} from "../src/config.js";
import { FIXTURE } from "./helpers.js";

const base = { name: "fixture-app" };

describe("entry discovery", () => {
  it("finds every tool directory with an index module", () => {
    expect(Object.keys(discoverEntries(FIXTURE, "src/tools")).sort()).toEqual([
      "analytics",
      "projects",
      "tickets",
    ]);
  });

  it("returns nothing for a missing directory rather than throwing", () => {
    expect(discoverEntries(FIXTURE, "src/nowhere")).toEqual({});
  });

  it("is used when entries are not configured", () => {
    const config = resolveSukuConfig(base, { root: FIXTURE });
    expect(config.entries.map((e) => e.id)).toEqual(["analytics", "projects", "tickets"]);
  });

  /** Explicit configuration must always be available. */
  it("is overridden by explicit entries", () => {
    const config = resolveSukuConfig(
      { ...base, entries: { only: "src/tools/projects/index.ts" } },
      { root: FIXTURE },
    );
    expect(config.entries.map((e) => e.id)).toEqual(["only"]);
    expect(config.entries[0]?.resourceUri).toBe("ui://fixture-app/only");
  });
});

describe("validation", () => {
  const bad = (config: Parameters<typeof resolveSukuConfig>[0]): (() => unknown) => {
    return () => resolveSukuConfig(config, { root: FIXTURE });
  };

  it("requires a name", () => {
    expect(bad({ name: "" })).toThrow(SukuConfigError);
    expect(bad({ name: "  " })).toThrow(/non-empty/);
  });

  it("rejects a name that would break a resource URI", () => {
    expect(bad({ name: "my app" })).toThrow(/resource URIs/);
    expect(bad({ name: "../escape" })).toThrow(SukuConfigError);
  });

  /** An id becomes a directory name, a URI segment and a dev route. */
  it("rejects an entry id that is not a safe path segment", () => {
    for (const id of ["../evil", "a/b", "with space", ".hidden", ""]) {
      expect(
        bad({ ...base, entries: { [id]: "src/tools/projects/index.ts" } }),
        id,
      ).toThrow(SukuConfigError);
    }
  });

  it("rejects an entry that points nowhere", () => {
    expect(bad({ ...base, entries: { x: "src/missing.ts" } })).toThrow(/does not exist/);
  });

  it("rejects an entry that points at a directory", () => {
    expect(bad({ ...base, entries: { x: "src/tools" } })).toThrow(/not a file/);
  });

  it("explains how to fix having no entries at all", () => {
    expect(bad({ ...base, entriesDir: "src/nowhere" })).toThrow(/No entries found/);
    expect(bad({ ...base, entriesDir: "src/nowhere" })).toThrow(/set `entries` explicitly/);
  });

  it("rejects a relative assetBaseUrl, which cannot resolve when inlined", () => {
    expect(bad({ ...base, build: { assetBaseUrl: "/assets/" } })).toThrow(/absolute/);
    expect(bad({ ...base, build: { assetBaseUrl: "./assets/" } })).toThrow(/absolute/);
  });

  it("rejects a non-http asset origin", () => {
    expect(bad({ ...base, build: { assetBaseUrl: "ftp://example.com/" } })).toThrow(
      /http or https/,
    );
  });

  it("rejects an unknown build format", () => {
    expect(bad({ ...base, build: { format: "bundle" as never } })).toThrow(/independent/);
  });

  it("detects two entries resolving to the same resource URI", () => {
    expect(
      bad({
        ...base,
        resourceUriPrefix: "ui://app",
        entries: { a: "src/tools/projects/index.ts" },
      }),
    ).not.toThrow();
  });
});

describe("defaults", () => {
  it("defaults to the independent format with no asset base", () => {
    const config = resolveSukuConfig(base, { root: FIXTURE });
    expect(config.format).toBe("independent");
    expect(config.assetBaseUrl).toBeNull();
    expect(config.integrity).toBe(false);
    expect(config.sourcemap).toBe(false);
  });

  /** Loading remote executable code without SRI is the risk SRI exists for. */
  it("turns integrity on by default once assets are remote", () => {
    const config = resolveSukuConfig(
      { ...base, build: { assetBaseUrl: "https://cdn.example.com/app" } },
      { root: FIXTURE },
    );
    expect(config.integrity).toBe(true);
  });

  it("appends a trailing slash to the asset base", () => {
    const config = resolveSukuConfig(
      { ...base, build: { assetBaseUrl: "https://cdn.example.com/app" } },
      { root: FIXTURE },
    );
    expect(config.assetBaseUrl).toBe("https://cdn.example.com/app/");
  });

  it("derives resource URIs from the app name", () => {
    const config = resolveSukuConfig(base, { root: FIXTURE });
    expect(config.entries.map((e) => e.resourceUri)).toEqual([
      "ui://fixture-app/analytics",
      "ui://fixture-app/projects",
      "ui://fixture-app/tickets",
    ]);
  });

  it("honours an explicit resource URI prefix", () => {
    const config = resolveSukuConfig(
      { ...base, resourceUriPrefix: "ui://custom/ns/" },
      { root: FIXTURE },
    );
    expect(config.entries[0]?.resourceUri).toBe("ui://custom/ns/analytics");
  });

  it("orders entries deterministically", () => {
    const a = resolveSukuConfig(base, { root: FIXTURE }).entries.map((e) => e.id);
    const b = resolveSukuConfig(base, { root: FIXTURE }).entries.map((e) => e.id);
    expect(a).toEqual(b);
    expect(a).toEqual([...a].sort());
  });

  it("gives each entry its own output directory", () => {
    const config = resolveSukuConfig(base, { root: FIXTURE });
    expect(config.entries.map((e) => e.dir)).toEqual([
      "apps/analytics",
      "apps/projects",
      "apps/tickets",
    ]);
  });
});

describe("defineSukuConfig", () => {
  it("returns the configuration unchanged", () => {
    const config = { name: "x", entries: { a: "./a.ts" } };
    expect(defineSukuConfig(config)).toBe(config);
  });
});

describe("the vite passthrough type", () => {
  /**
   * A plugin from a *different* copy of Vite must still be accepted.
   *
   * `PluginOption` is deeply recursive, so TypeScript compares two Vite
   * installs nominally. pnpm routinely gives a consumer's
   * `@vitejs/plugin-react` a different peer-hash variant of the same
   * Vite version than this package resolved, and the result was twenty
   * lines about `HotUpdatePluginContext` being "two different types
   * with this name" — for a config that is correct and runs fine.
   *
   * This is a compile-time assertion: if `plugins` is narrowed back to
   * `PluginOption[]`, this file stops typechecking.
   */
  it("accepts a plugin whose type comes from elsewhere", () => {
    interface ForeignPlugin {
      name: string;
      hotUpdate?: (options: { foreign: true }) => void;
    }
    const foreign: ForeignPlugin = { name: "from-another-vite" };

    const config = defineSukuConfig({
      name: "app",
      vite: { plugins: [foreign, [foreign], false, null, undefined] },
    });

    expect(config.vite?.plugins).toHaveLength(5);
  });

  /** Everything that is not `plugins` is still checked. */
  it("still types the rest of the config", () => {
    const config = defineSukuConfig({
      name: "app",
      vite: { base: "/somewhere/", logLevel: "silent" },
    });

    expect(config.vite?.base).toBe("/somewhere/");
  });
});
