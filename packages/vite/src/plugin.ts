import { relative } from "node:path";

import type { Plugin } from "vite";

import type { ResolvedEntry, ResolvedSukuConfig } from "./config.js";
import {
  RESOLVED_RUNTIME_ID,
  RUNTIME_ID,
  discoverFixtures,
  runtimeModule,
} from "./virtual.js";

const MOCK_PACKAGE = "@code4mk-dev/mcp-suku-mock";

/** Only these reach the bundle. A .env file routinely holds API keys. */
export const INJECTED_ENV_KEYS = [
  "SUKU_MOCK",
  "SUKU_SCENARIO",
  "SUKU_MOCK_LATENCY",
  "SUKU_MOCK_ERROR_RATE",
  "SUKU_MOCK_STRICT",
  "SUKU_MOCK_INSPECTOR",
] as const;

export interface SukuPluginOptions {
  readonly config: ResolvedSukuConfig;
  readonly entry: ResolvedEntry;
  readonly mock: boolean;
  readonly scenario?: string | undefined;
  readonly latency?: number | readonly [number, number] | "never" | undefined;
  readonly errorRate?: number | undefined;
  readonly strict?: boolean | undefined;
  /** Mount the dev inspector. Never true in a build. */
  readonly inspector?: boolean | undefined;
  /** Dev only: fixtures per entry, selected by the preview route. */
  readonly entryFixtures?: Readonly<Record<string, readonly string[]>> | undefined;
  readonly devPrefix?: string | undefined;
}

export function sukuPlugin(options: SukuPluginOptions): Plugin {
  const { config, entry, mock } = options;
  const fixtures = mock ? discoverFixtures(config, entry.id) : [];
  const fixtureSet = new Set(fixtures);

  return {
    name: "suku",
    enforce: "pre",

    config() {
      // Literals, so `if (import.meta.env.SUKU_MOCK)` is eliminated
      // rather than evaluated at runtime.
      return {
        define: {
          "import.meta.env.SUKU_MOCK": JSON.stringify(mock),
          "import.meta.env.SUKU_SCENARIO": JSON.stringify(options.scenario ?? null),
        },
      };
    },

    resolveId(source, importer) {
      if (source === RUNTIME_ID) return RESOLVED_RUNTIME_ID;

      if (!mock && source === MOCK_PACKAGE) {
        const from = importer ? relative(config.root, importer) : "an entry";
        this.error(
          `${from} imports ${MOCK_PACKAGE}, but this is a production build.\n\n` +
            `The mock layer must not reach production output. Import ` +
            `"${RUNTIME_ID}" instead and call createRuntime(): it resolves to ` +
            `the mock transport in development and the real bridge in a build, ` +
            `with no change to your code.`,
        );
      }

      return null;
    },

    load(id) {
      if (id !== RESOLVED_RUNTIME_ID) return null;
      return runtimeModule({
        mock,
        fixtures,
        scenario: options.scenario,
        latency: options.latency,
        errorRate: options.errorRate,
        strict: options.strict,
        inspector: options.inspector ?? false,
        appInfo: {
          // Entry-qualified, so a host log names the tool, not just the app.
          name: `${options.config.name}/${options.entry.id}`,
          version: options.config.version,
        },
        ...(options.entryFixtures ? { entryFixtures: options.entryFixtures } : {}),
        ...(options.devPrefix ? { devPrefix: options.devPrefix } : {}),
      });
    },

    transform(_code, id) {
      // A fixture pulled into a production graph is an error, not a
      // warning: fixtures are committed source and may hold data that
      // was never meant to ship.
      if (!mock && isFixturePath(id) && !fixtureSet.has(id)) {
        this.error(
          `${relative(config.root, id)} looks like a fixture module and is ` +
            `imported by a production build.\n\n` +
            `Fixtures must not ship. Move the import behind "${RUNTIME_ID}", ` +
            `or rename the file if it is not a fixture.`,
        );
      }
      return null;
    },
  };
}

function isFixturePath(id: string): boolean {
  const path = id.split("?")[0] ?? id;
  return /(^|[/\\])mocks?([/\\]|\.(?:ts|tsx|js|jsx)$)/.test(path);
}

/** The generated entry document. Consumers write no HTML. */
export function entryHtml(entry: ResolvedEntry, scriptSrc: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(entry.id)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="${escapeHtml(scriptSrc)}"></script>
  </body>
</html>
`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
