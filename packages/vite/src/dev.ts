import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";

import {
  createServer,
  loadEnv,
  mergeConfig,
  type InlineConfig,
  type Plugin,
  type ViteDevServer,
} from "vite";

import { resolveSukuConfig, type ResolvedSukuConfig, type SukuConfig } from "./config.js";
import { entryHtml, sukuPlugin } from "./plugin.js";
import { resolveMockSettings, type ResolvedMockSettings } from "./settings.js";
import { discoverFixtures } from "./virtual.js";

/** Every preview route lives under this prefix. */
export const DEV_PREFIX = "/__suku/";

export interface DevOptions {
  config: SukuConfig;
  root?: string;
  /** Above SUKU_MOCK. */
  mock?: boolean;
  scenario?: string;
  port?: number;
  host?: string | boolean;
  open?: boolean;
  env?: Record<string, string | undefined>;
}

export interface DevServer {
  readonly server: ViteDevServer;
  readonly config: ResolvedSukuConfig;
  readonly settings: ResolvedMockSettings;
  readonly urls: Readonly<Record<string, string>>;
  readonly banner: string;
  /** Scenario names the loaded fixtures declare, sorted. */
  readonly scenarios: readonly string[];
  close(): Promise<void>;
}

/**
 * Start the development server.
 *
 * One Vite server serves every entry, unlike the build, which runs one
 * per entry. Dev has no chunking to keep apart, and one server means one
 * port, one HMR socket and one module graph to warm.
 */
export async function startDevServer(options: DevOptions): Promise<DevServer> {
  const config = resolveSukuConfig(options.config, { root: options.root, mode: "dev" });

  const loaded = loadEnv("development", config.root, "SUKU_");
  const env = { ...loaded, ...options.env };

  const settings = resolveMockSettings({
    cli: {
      ...(options.mock === undefined ? {} : { mock: options.mock }),
      ...(options.scenario === undefined ? {} : { scenario: options.scenario }),
    },
    env,
    config: config.mock,
    mode: "dev",
  });

  const inline: InlineConfig = mergeConfig(config.vite, {
    configFile: false,
    root: config.root,
    envDir: config.root,
    // Only an explicit public namespace reaches client code.
    // `SUKU_` is this project's own prefix, so a developer will
    // naturally put project values behind it — including secrets.
    // Vite exposes every variable matching the prefix, so using
    // `SUKU_` here would bake `SUKU_API_KEY` into a document that
    // anyone able to read the resource can read. The settings keys
    // are read by tooling and injected as resolved literals via
    // `define`; they are never passed through as environment.
    envPrefix: "SUKU_PUBLIC_",
    appType: "custom",
    server: {
      ...(options.port === undefined ? {} : { port: options.port }),
      ...(options.host === undefined ? {} : { host: options.host }),
      ...(options.open === undefined ? {} : { open: options.open }),
    },
    plugins: [
      sukuPlugin({
        config,
        // One plugin instance serves every entry in dev. It carries
        // every entry's fixtures and picks by preview route, so opening
        // one tool shows it as a host would open it.
        entry: config.entries[0]!,
        entryFixtures: Object.fromEntries(
          config.entries.map((entry) => [entry.id, discoverFixtures(config, entry.id)]),
        ),
        devPrefix: DEV_PREFIX,
        mock: settings.enabled,
        scenario: settings.scenario,
        latency: settings.latency,
        errorRate: settings.errorRate,
        strict: settings.strict,
        inspector: settings.enabled && settings.inspector,
      }),
      previewRoutes(config, settings),
      watchEnv(config),
    ],
  } satisfies InlineConfig);

  const server = await createServer(inline);
  await server.listen();

  const base = resolveLocalUrl(server, options.port);
  const scenarios = settings.enabled ? await readScenarios(server, config) : [];
  const urls = Object.fromEntries(
    config.entries.map((entry) => [entry.id, `${base}${DEV_PREFIX}${entry.id}`]),
  );

  return {
    server,
    config,
    settings,
    urls,
    scenarios,
    banner: banner(config, settings, base, scenarios),
    close: () => server.close(),
  };
}

/**
 * Serve a generated document per entry.
 *
 * The consumer writes no HTML in development either; the same generator
 * the build uses produces these, so what is previewed is what ships.
 */
function previewRoutes(config: ResolvedSukuConfig, settings: ResolvedMockSettings): Plugin {
  return {
    name: "suku:preview-routes",

    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = (request.url ?? "/").split("?")[0] ?? "/";
        if (!url.startsWith(DEV_PREFIX)) {
          if (url !== "/") return next();
          return send(response, 200, indexPage(config, settings));
        }

        const id = url.slice(DEV_PREFIX.length).replace(/\/$/, "");
        if (id === "") return send(response, 200, indexPage(config, settings));

        const entry = config.entries.find((candidate) => candidate.id === id);
        if (!entry) {
          return send(
            response,
            404,
            notFoundPage(config, id),
          );
        }

        const source = `/${relative(config.root, entry.file).split("\\").join("/")}`;
        const html = entryHtml(entry, source);

        try {
          // Through Vite, so HMR and plugin transforms apply.
          send(response, 200, await server.transformIndexHtml(request.url ?? url, html));
        } catch (cause) {
          next(cause);
        }
      });
    },
  };
}

/**
 * Restart when a .env file changes.
 *
 * Mock settings are read once at startup and baked into the virtual
 * runtime module, so keeping a stale value would quietly contradict the
 * file the developer just edited.
 */
function watchEnv(config: ResolvedSukuConfig): Plugin {
  return {
    name: "suku:watch-env",

    configureServer(server) {
      const files = [".env", ".env.local", ".env.development", ".env.development.local"]
        .map((name) => resolve(config.root, name))
        .filter(existsSync);

      server.watcher.add(files);
      server.watcher.on("change", (path) => {
        if (!files.includes(path)) return;
        server.config.logger.info(
          `\n  ${relative(config.root, path)} changed — restarting to re-resolve settings.`,
        );
        void server.restart();
      });
    },
  };
}

function send(response: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body: string) => void }, status: number, html: string): void {
  response.statusCode = status;
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(html);
}

function resolveLocalUrl(server: ViteDevServer, requested: number | undefined): string {
  const address = server.httpServer?.address();
  const port =
    typeof address === "object" && address ? address.port : (requested ?? 5173);
  return `http://localhost:${port}`;
}

/**
 * Scenario names, read by executing the fixture modules.
 *
 * Through the running server, so a TypeScript fixture needs no separate
 * loader and the project's own aliases apply. A fixture that throws must
 * not stop the server from starting: the developer needs the error, and
 * an unreachable dev server is a worse way to deliver it.
 */
async function readScenarios(
  server: ViteDevServer,
  config: ResolvedSukuConfig,
): Promise<string[]> {
  const files = new Set<string>();
  for (const entry of config.entries) {
    for (const file of discoverFixtures(config, entry.id)) files.add(file);
  }

  const names = new Set<string>();
  for (const file of files) {
    try {
      const module = (await server.ssrLoadModule(file)) as {
        default?: { scenarios?: Record<string, unknown> };
      };
      for (const name of Object.keys(module.default?.scenarios ?? {})) names.add(name);
    } catch (cause) {
      server.config.logger.warn(
        `\n  Could not read scenarios from ${relative(config.root, file)}: ` +
          `${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  }
  return [...names].sort();
}

export function banner(
  config: ResolvedSukuConfig,
  settings: ResolvedMockSettings,
  base: string,
  scenarios: readonly string[] = [],
): string {
  const lines: string[] = ["", `SUKU  ${config.name}`, ""];

  lines.push(`Transport: ${settings.describe()}`);
  if (settings.enabled) {
    const fixtures = config.entries.filter(
      (entry) => discoverFixtures(config, entry.id).length > 0,
    ).length;
    lines.push(
      `           ${fixtures} fixture set${fixtures === 1 ? "" : "s"}, ` +
        `scenario: ${settings.scenario ?? "(default)"}`,
    );
  }

  lines.push("", `Local: ${base}`, "", "Applications:", "");
  for (const entry of config.entries) {
    lines.push(`  ${entry.id}`);
    lines.push(`  ${base}${DEV_PREFIX}${entry.id}`);
    lines.push("");
  }

  if (settings.enabled) {
    lines.push(`Scenarios: ${scenarios.length > 0 ? scenarios.join(", ") : "none"}`);
    lines.push("Append ?scenario=<name> to any URL.", "");
    lines.push("Run with SUKU_MOCK=false, or `suku dev --no-mock`, to use a real server.");
  } else {
    lines.push("Mocking is off; the app runs against whatever host you have configured.");
  }

  return lines.join("\n");
}

function indexPage(config: ResolvedSukuConfig, settings: ResolvedMockSettings): string {
  const items = config.entries
    .map(
      (entry) =>
        `<li><a href="${DEV_PREFIX}${entry.id}">${escape(entry.id)}</a>` +
        `<code>${escape(entry.resourceUri)}</code></li>`,
    )
    .join("");

  return page(
    config.name,
    `<h1>${escape(config.name)}</h1>
     <p class="meta">Transport: ${escape(settings.describe())}</p>
     <ul>${items}</ul>
     <p class="meta">Append <code>?scenario=&lt;name&gt;</code> to any link.</p>`,
  );
}

function notFoundPage(config: ResolvedSukuConfig, id: string): string {
  const known = config.entries
    .map((entry) => `<li><a href="${DEV_PREFIX}${entry.id}">${escape(entry.id)}</a></li>`)
    .join("");

  return page(
    "Not found",
    `<h1>No entry “${escape(id)}”</h1>
     <p class="meta">This project defines:</p>
     <ul>${known}</ul>`,
  );
}

function page(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escape(title)}</title>
    <style>
      body { font: 14px/1.5 ui-sans-serif, system-ui, sans-serif; margin: 48px auto; max-width: 42rem; }
      ul { list-style: none; padding: 0; }
      li { padding: 8px 0; border-bottom: 1px solid #0001; display: flex; justify-content: space-between; gap: 16px; }
      code { color: #0008; font-size: 12px; }
      .meta { color: #0008; }
    </style>
  </head>
  <body>${body}</body>
</html>
`;
}

function escape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
