import { buildSuku, type SukuConfig } from "@code4mk/mcp-suku-vite";
import { createServer, type Server } from "node:http";
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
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
