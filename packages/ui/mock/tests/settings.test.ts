import { describe, expect, it } from "vitest";

import { parseBoolean, parseLatency, resolveMockSettings } from "../src/settings.js";

describe("parseBoolean", () => {
  it("accepts the documented truthy and falsy spellings", () => {
    for (const yes of ["1", "true", "on", "yes", "TRUE", " On "]) {
      expect(parseBoolean(yes)).toBe(true);
    }
    for (const no of ["0", "false", "off", "no", "FALSE", " Off "]) {
      expect(parseBoolean(no)).toBe(false);
    }
  });

  it("treats anything else as unset rather than guessing", () => {
    expect(parseBoolean(undefined)).toBeUndefined();
    expect(parseBoolean("maybe")).toBeUndefined();
    expect(parseBoolean("")).toBeUndefined();
  });
});

describe("parseLatency", () => {
  it("reads a single value, a range, and never", () => {
    expect(parseLatency("500")).toBe(500);
    expect(parseLatency("120-400")).toEqual([120, 400]);
    expect(parseLatency(" 120 - 400 ")).toEqual([120, 400]);
    expect(parseLatency("never")).toBe("never");
  });

  it("orders a reversed range rather than rejecting it", () => {
    expect(parseLatency("400-120")).toEqual([120, 400]);
  });

  it("ignores nonsense", () => {
    expect(parseLatency("soon")).toBeUndefined();
    expect(parseLatency("-5")).toBeUndefined();
  });
});

describe("resolveMockSettings", () => {
  it("mocks by default in dev and uses the bridge in build", () => {
    expect(resolveMockSettings({ mode: "dev" }).enabled).toBe(true);
    expect(resolveMockSettings({ mode: "build" }).enabled).toBe(false);
  });

  it("lets the environment override config", () => {
    const settings = resolveMockSettings({
      env: { SUKU_MOCK: "false" },
      config: { enabled: true },
    });
    expect(settings.enabled).toBe(false);
    expect(settings.sources.enabled).toBe("env");
  });

  it("lets a CLI flag override the environment", () => {
    const settings = resolveMockSettings({
      cli: { mock: true },
      env: { SUKU_MOCK: "false" },
      config: { enabled: false },
    });
    expect(settings.enabled).toBe(true);
    expect(settings.sources.enabled).toBe("cli");
  });

  it("resolves config enabled:'dev' against the mode", () => {
    expect(resolveMockSettings({ config: { enabled: "dev" }, mode: "build" }).enabled).toBe(
      false,
    );
    expect(resolveMockSettings({ config: { enabled: "dev" }, mode: "dev" }).enabled).toBe(
      true,
    );
  });

  it("runs on the bridge with no config and no environment in build", () => {
    const settings = resolveMockSettings({ mode: "build" });
    expect(settings.enabled).toBe(false);
    expect(settings.sources.enabled).toBe("default");
  });

  it("resolves scenario by the same precedence", () => {
    expect(
      resolveMockSettings({
        cli: { scenario: "empty" },
        env: { SUKU_SCENARIO: "slow" },
        config: { scenario: "failing" },
      }).scenario,
    ).toBe("empty");

    expect(
      resolveMockSettings({
        env: { SUKU_SCENARIO: "slow" },
        config: { scenario: "failing" },
      }).scenario,
    ).toBe("slow");

    expect(resolveMockSettings({ config: { scenario: "failing" } }).scenario).toBe(
      "failing",
    );
  });

  it("ignores an empty scenario variable", () => {
    const settings = resolveMockSettings({
      env: { SUKU_SCENARIO: "  " },
      config: { scenario: "failing" },
    });
    expect(settings.scenario).toBe("failing");
  });

  it("reads latency, error rate, inspector and strict from the environment", () => {
    const settings = resolveMockSettings({
      env: {
        SUKU_MOCK_LATENCY: "120-400",
        SUKU_MOCK_ERROR_RATE: "0.25",
        SUKU_MOCK_INSPECTOR: "false",
        SUKU_MOCK_STRICT: "off",
      },
    });
    expect(settings.latency).toEqual([120, 400]);
    expect(settings.errorRate).toBe(0.25);
    expect(settings.inspector).toBe(false);
    expect(settings.strict).toBe(false);
  });

  it("clamps an out-of-range error rate", () => {
    expect(resolveMockSettings({ env: { SUKU_MOCK_ERROR_RATE: "5" } }).errorRate).toBe(1);
    expect(resolveMockSettings({ env: { SUKU_MOCK_ERROR_RATE: "-1" } }).errorRate).toBe(0);
  });

  it("defaults strict on, so a missing fixture is loud", () => {
    expect(resolveMockSettings({}).strict).toBe(true);
  });

  /** A silently-on mock is a bad debugging hour. */
  it("describes the transport and why", () => {
    expect(resolveMockSettings({ env: { SUKU_MOCK: "true" } }).describe()).toBe(
      "mock (SUKU_MOCK from env)",
    );
    expect(resolveMockSettings({ cli: { mock: false } }).describe()).toBe(
      "bridge (--no-mock)",
    );
    expect(resolveMockSettings({ config: { enabled: true } }).describe()).toBe(
      "mock (suku.config.ts)",
    );
    expect(resolveMockSettings({ mode: "build" }).describe()).toBe("bridge (default)");
  });
});
