/**
 * Simulated delay for one call. Mirrors the mock package's own type;
 * declared here so build tooling needs no runtime dependency on it.
 */
export type SukuLatency = number | readonly [number, number] | "never";

export type SettingSource = "cli" | "env" | "config" | "default";

export interface MockConfig {
  /** "dev" → mock in dev, bridge in build. Default. */
  enabled?: boolean | "dev";
  scenario?: string;
  latency?: SukuLatency;
  errorRate?: number;
  inspector?: boolean;
  strict?: boolean;
}

export interface MockCliFlags {
  mock?: boolean;
  scenario?: string;
}

export interface ResolveMockSettingsInput {
  /** Highest precedence. */
  cli?: MockCliFlags;
  /** `process.env`, including anything loaded from .env files. */
  env?: Record<string, string | undefined>;
  /** From suku.config.ts. */
  config?: MockConfig;
  /** "dev" or "build". Decides what `enabled: "dev"` means. */
  mode?: "dev" | "build";
}

export interface ResolvedMockSettings {
  readonly enabled: boolean;
  readonly scenario: string | undefined;
  readonly latency: SukuLatency;
  readonly errorRate: number;
  readonly inspector: boolean;
  readonly strict: boolean;
  readonly sources: {
    readonly enabled: SettingSource;
    readonly scenario: SettingSource;
    readonly latency: SettingSource;
    readonly errorRate: SettingSource;
    readonly inspector: SettingSource;
    readonly strict: SettingSource;
  };
  /** One line for the startup banner, e.g. `mock (SUKU_MOCK from env)`. */
  describe(): string;
}

const TRUTHY = new Set(["1", "true", "on", "yes"]);
const FALSY = new Set(["0", "false", "off", "no"]);

export function parseBoolean(raw: string | undefined): boolean | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim().toLowerCase();
  if (TRUTHY.has(value)) return true;
  if (FALSY.has(value)) return false;
  return undefined;
}

export function parseLatency(raw: string | undefined): SukuLatency | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim();
  if (value === "never") return "never";

  const range = /^(\d+)\s*-\s*(\d+)$/.exec(value);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    return min <= max ? ([min, max] as const) : ([max, min] as const);
  }

  const single = Number(value);
  return Number.isFinite(single) && single >= 0 ? single : undefined;
}

function parseRate(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw.trim());
  if (!Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, value));
}

function pick<T>(
  candidates: ReadonlyArray<readonly [T | undefined, SettingSource]>,
  fallback: T,
): { value: T; source: SettingSource } {
  for (const [value, source] of candidates) {
    if (value !== undefined) return { value, source };
  }
  return { value: fallback, source: "default" };
}

/**
 * Resolve mock settings, highest precedence first:
 * CLI flag, then environment (including .env), then config, then default.
 *
 * Mocking is optional in full. With no config block and no environment
 * variable, a build runs on the real bridge and a dev server mocks.
 */
export function resolveMockSettings(
  input: ResolveMockSettingsInput = {},
): ResolvedMockSettings {
  const { cli = {}, env = {}, config = {}, mode = "dev" } = input;

  const configEnabled =
    config.enabled === "dev" ? mode === "dev" : config.enabled;

  const enabled = pick<boolean>(
    [
      [cli.mock, "cli"],
      [parseBoolean(env["SUKU_MOCK"]), "env"],
      [configEnabled, "config"],
    ],
    mode === "dev",
  );

  const scenario = pick<string | undefined>(
    [
      [cli.scenario, "cli"],
      [env["SUKU_SCENARIO"]?.trim() || undefined, "env"],
      [config.scenario, "config"],
    ],
    undefined,
  );

  const latency = pick<SukuLatency>(
    [
      [parseLatency(env["SUKU_MOCK_LATENCY"]), "env"],
      [config.latency, "config"],
    ],
    0,
  );

  const errorRate = pick<number>(
    [
      [parseRate(env["SUKU_MOCK_ERROR_RATE"]), "env"],
      [config.errorRate, "config"],
    ],
    0,
  );

  const inspector = pick<boolean>(
    [
      [parseBoolean(env["SUKU_MOCK_INSPECTOR"]), "env"],
      [config.inspector, "config"],
    ],
    true,
  );

  const strict = pick<boolean>(
    [
      [parseBoolean(env["SUKU_MOCK_STRICT"]), "env"],
      [config.strict, "config"],
    ],
    true,
  );

  return {
    enabled: enabled.value,
    scenario: scenario.value,
    latency: latency.value,
    errorRate: errorRate.value,
    inspector: inspector.value,
    strict: strict.value,
    sources: {
      enabled: enabled.source,
      scenario: scenario.source,
      latency: latency.source,
      errorRate: errorRate.source,
      inspector: inspector.source,
      strict: strict.source,
    },
    describe(): string {
      const transport = enabled.value ? "mock" : "bridge";
      const because =
        enabled.source === "env"
          ? "SUKU_MOCK from env"
          : enabled.source === "cli"
            ? enabled.value
              ? "--mock"
              : "--no-mock"
            : enabled.source === "config"
              ? "suku.config.ts"
              : "default";
      return `${transport} (${because})`;
    },
  };
}
