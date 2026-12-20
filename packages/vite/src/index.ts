export {
  addLoadGuard,
  applyIntegrity,
  assetLoadGuard,
  collectAssets,
  inlineAssets,
  readReferences,
  subresourceIntegrity,
  type AssetRef,
  type AssetType,
} from "./assets.js";
export {
  buildSuku,
  describeStrategy,
  readManifest,
  SukuBuildError,
  type BuildOptions,
  type BuildResult,
  type EntryResult,
} from "./build.js";
export {
  defineSukuConfig,
  discoverEntries,
  resolveSukuConfig,
  SukuConfigError,
  type ResolvedEntry,
  type ResolvedSukuConfig,
  type SukuBuildConfig,
  type SukuConfig,
  type SukuFormat,
  type SukuMockBuildConfig,
} from "./config.js";
export {
  MANIFEST_VERSION,
  serializeManifest,
  validateManifest,
  type ManifestEntry,
  type SukuManifest,
  type ValidationIssue,
} from "./manifest.js";
export { INJECTED_ENV_KEYS, entryHtml, sukuPlugin, type SukuPluginOptions } from "./plugin.js";
// The CLI is deliberately NOT re-exported here. A project's
// suku.config.ts imports `defineSukuConfig` from this module, and the
// CLI loads that config while it is itself still evaluating. Re-exporting
// the CLI made the config's import re-enter a module whose top-level
// await had not settled, which deadlocks: the process exits 13 with no
// output. Import the CLI from "@code4mk-dev/mcp-suku-vite/cli" instead.
export {
  DEV_PREFIX,
  banner,
  startDevServer,
  type DevOptions,
  type DevServer,
} from "./dev.js";
export {
  parseBoolean,
  parseLatency,
  resolveMockSettings,
  type MockCliFlags,
  type MockConfig,
  type ResolvedMockSettings,
  type ResolveMockSettingsInput,
  type SettingSource,
  type SukuLatency,
} from "./settings.js";
export { RUNTIME_ID, discoverFixtures, runtimeModule } from "./virtual.js";
export { validateOutput, type OutputReport } from "./validate.js";
