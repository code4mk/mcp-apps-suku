import { buildSuku } from "@code4mk-dev/mcp-suku-vite";

import config from "../suku.config.js";

const root = new URL("..", import.meta.url).pathname;
const validate = process.argv.includes("--validate");

// --validate already reports the strategy; printing it again here would
// be a second source of truth for the same line.
const result = await buildSuku({ config, root, validate });

console.log(`\nBuilt ${Object.keys(result.manifest.entries).length} tools:`);
for (const [id, entry] of Object.entries(result.manifest.entries)) {
  console.log(`  ${id.padEnd(12)} ${entry.resourceUri}`);
}
console.log(`\nManifest: ${result.manifestPath}`);
