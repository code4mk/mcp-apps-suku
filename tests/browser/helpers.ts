import react from "@vitejs/plugin-react";
import { build as viteBuild } from "vite";

import { buildSuku, type SukuConfig } from "@code4mk-dev/mcp-suku-vite";
import { createServer, type Server } from "node:http";
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

export const PROJECT = resolve(process.cwd(), "packages/vite/tests/fixture");

const temporary: string[] = [];

export function cleanup(): void {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/** A directory a build can target, created before the build runs. */
export function outputDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "suku-browser-"));
  temporary.push(dir);
  return dir;
}

export async function build(
  config: Partial<SukuConfig> = {},
  into?: string,
): Promise<string> {
  const outDir = into ?? outputDir();

  await buildSuku({
    root: PROJECT,
    logger: () => undefined,
    config: { name: "browser-app", ...config, build: { outDir, ...config.build } },
  });
  return outDir;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

export interface StaticServer {
  readonly origin: string;
  close(): Promise<void>;
}

/**
 * Serve a directory over HTTP.
 *
 * Permissive CORS, because a cross-origin module script is *read*, not
 * merely executed: without it the browser refuses the script even when
 * the CSP allows the origin.
 */
export async function serveStatic(
  dir: string,
  options: { corrupt?: string } = {},
): Promise<StaticServer> {
  const server: Server = createServer((request, response) => {
    const path = (request.url ?? "/").split("?")[0] ?? "/";
    const file = join(dir, decodeURIComponent(path));

    response.setHeader("Access-Control-Allow-Origin", "*");

    if (options.corrupt && path.endsWith(options.corrupt)) {
      // Same URL, different bytes: what a tampered CDN looks like.
      response.statusCode = 200;
      response.setHeader("Content-Type", TYPES[extname(file)] ?? "text/plain");
      response.end("/* tampered */\n");
      return;
    }

    if (!existsSync(file) || !statSync(file).isFile()) {
      response.statusCode = 404;
      response.end("not found");
      return;
    }

    response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    createReadStream(file).pipe(response);
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;

  return {
    origin: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done());
      }),
  };
}

/**
 * Builds a tiny app with **plain Vite**: no Suku plugin, no virtual
 * module, a hand-written `index.html`.
 *
 * This is the adoption path for someone who already has a Vite app and
 * wants Suku's React layer without changing their build. It is also the
 * sharpest test of the transport seam: if the runtime only worked when
 * the plugin generated `virtual:suku/runtime`, the packages would be
 * unusable outside a Suku build and nothing else here would catch it,
 * because every other test goes through the plugin.
 */
export async function buildPlainVite(): Promise<string> {
  // Inside the repo, not the system temp directory: Node resolves
  // packages by walking up from the importing file, so a project in
  // /tmp cannot see react at all. A real consumer's app sits next to
  // its own node_modules, and this reproduces that.
  const root = mkdtempSync(join(resolve(process.cwd(), "node_modules"), ".suku-plain-"));
  temporary.push(root);

  writeFileSync(
    join(root, "index.html"),
    `<!doctype html><html><head><meta charset="utf-8"><title>Plain</title></head>` +
      `<body><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>`,
  );

  writeFileSync(
    join(root, "main.tsx"),
    `import { createMockRuntime } from "@code4mk-dev/mcp-suku-mock";
import { SukuProvider, useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

const mocks = {
  invocation: { toolName: "get_projects", input: {} },
  tools: {
    get_projects: { structuredContent: { projects: [{ id: "p1", name: "Atlas" }] } },
    refresh: { structuredContent: { projects: [{ id: "p2", name: "Refreshed" }] } },
  },
};

function View() {
  const invocation = useToolInvocation();
  const { call, data } = useMcpTool("refresh");
  const shown =
    (data?.structuredContent as any)?.projects ??
    (invocation?.result?.structuredContent as any)?.projects ??
    [];
  return (
    <div>
      <span data-testid="tool">{invocation?.toolName ?? "none"}</span>
      <ul data-testid="list">
        {shown.map((p: any) => (
          <li key={p.id}>{p.name}</li>
        ))}
      </ul>
      <button onClick={() => void call({})}>Refresh</button>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SukuProvider createRuntime={() => createMockRuntime({ mocks, latency: 0 })}>
      <View />
    </SukuProvider>
  </StrictMode>,
);
`,
  );

  const outDir = join(root, "dist");
  await viteBuild({
    root,
    logLevel: "silent",
    plugins: [react()],
    build: { outDir },
    // The packages are workspace links, so Vite must follow them out of
    // this temporary root to resolve React to one copy.
    resolve: { preserveSymlinks: false },
  });

  return outDir;
}
