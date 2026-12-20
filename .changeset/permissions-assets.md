---
"@code4mk-dev/mcp-suku-server": minor
"@code4mk-dev/mcp-suku-vite": minor
---

Request sandbox permissions, and warn about assets nothing can load.

`registerSukuResource` now takes `permissions`, emitted as the spec's
`_meta.ui.permissions`: `camera`, `microphone`, `geolocation`,
`clipboardWrite`. A UI that records audio or video could not ask for
access before this — the field existed in the SDK and Suku never wrote
it. A name the spec does not define now fails the build, because a host
silently ignores one it does not recognise.

Playing media never needed a permission; capturing always did.

The build also warns when an entry emits a file nothing will load.
Without `assetBaseUrl` the document is served as a self-contained
string, so a font or image over `assetsInlineLimit` — emitted as its own
file and referenced only by a `url(...)` in the CSS — resolves against a
directory that is not there. The stylesheet loads, the rule applies, the
fetch fails, and the browser falls back with nothing logged anywhere.
The warning names the file and the two ways out.

`build.outDir` is now covered by a test for the split layout — a project
that builds into a sibling package's `ui/` directory. It already worked;
nothing pinned it, and the build empties each entry's own folder rather
than the whole output directory, which is what makes sharing that
directory with hand-written files safe.
