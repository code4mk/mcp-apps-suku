# @code4mk-dev/mcp-suku-server

Read a [Suku](https://github.com/code4mk/mcp-apps-suku) manifest and
serve its UI resources from any TypeScript MCP server.

```bash
pnpm add @code4mk-dev/mcp-suku-server
```

## Use

```ts
import { loadManifest, toolMeta } from "@code4mk-dev/mcp-suku-server";
import { registerSukuResources } from "@code4mk-dev/mcp-suku-server/mcp";

const loaded = loadManifest("./dist");

// One UI resource per entry, assets inlined when the host reads it.
registerSukuResources(server, loaded);

registerAppTool(server, "get_projects", {
  // Points this tool at the UI the build produced.
  _meta: toolMeta(loaded, "projects", { visibility: ["model", "app"] }),
  …
}, handler);
```

## Why a package and not a snippet

The inlining helper has to escape `</script>` inside a bundle, or a
script's own contents can close its tag and break out. That is a
security property, and copying half of a snippet is how it gets dropped.

## Two serving strategies

**Strategy B — serve-time inlining (default).** The server reads the
entry's HTML and its assets and emits one self-contained document.
Nothing is fetched, so it works in a host that renders through `srcdoc`
or a blob URL, where a relative path has no base to resolve against.

**Strategy A — assets over HTTP.** The build writes absolute URLs. Use
`resourceMeta({ … })` to emit the asset origin into the resource's CSP —
`registerSukuResources` does this for you. Three separate controls must
all be satisfied; see §8.4 of the spec.

## Serving from another language

Nothing here is privileged. A server reads `dist/suku-manifest.json`,
which names every entry, its document, and the assets it needs; it never
scans a directory or parses HTML to find that out. Any language that can
read JSON and serve a string can host a Suku build, and §8.4 of the spec
states the rules a document must satisfy.

A Python implementation lived in `examples/multi-tool/server-python`
until it was removed, along with the test asserting the two produced
byte-identical documents. If you write a server in another language,
test it against this one's output rather than against the prose.

## Licence

MIT © code4mk
