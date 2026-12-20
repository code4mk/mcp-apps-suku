# Serving a build from your MCP server

A Suku build is a directory and a manifest. Nothing in it is specific to
a language or a server framework: your server reads the manifest, turns
each entry into one HTML string, and registers that string as an MCP
resource.

Suku ships no server, because which language registers the build is your
decision and not one a UI framework should make for you. This page is the
contract. A worked TypeScript implementation lives in
[`reference/server`](../reference/server), and the repository's own
end-to-end tests run it, so it is known to work rather than merely
written down.

## Where to put it

Two directories: your server, and the Suku project whose build it serves.

```text
acme-mcp/
├── mcp-server/
│   ├── {your code}/
│   ├── {your entry point}
│   └── ui/              <- the build lands here
│       └── *            # one directory per tool, plus suku-manifest.json
└── mcp-apps/            <- the Suku project
```

Point the build at it from the Suku project's config:

```ts
// mcp-apps/suku.config.ts
export default defineSukuConfig({
  name: "acme",
  build: { outDir: "../mcp-server/ui" },
});
```

`build.outDir` is resolved against the Suku project root, so a relative
path like this one works wherever the repository is checked out. Suku
empties each **entry's own** folder rather than the whole of `outDir`, so
hand-written files elsewhere under `ui/` survive a rebuild.

The two can also be one directory, or two repositories — nothing in the
contract below cares. All your server needs is a path containing
`suku-manifest.json`.

## What the build gives you

```text
dist/
├── suku-manifest.json
└── apps/
    └── greeting/
        ├── index.html
        └── assets/
```

`suku-manifest.json`:

```json
{
  "version": 1,
  "app": "project-management",
  "format": "independent",
  "assetBaseUrl": null,
  "entries": {
    "analytics": {
      "dir": "apps/analytics",
      "file": "apps/analytics/index.html",
      "resourceUri": "ui://project-management/analytics",
      "assets": [
        { "path": "apps/analytics/assets/index-DSkX7spi.js", "type": "script" },
        { "path": "apps/analytics/assets/index-VQaYRj3c.css", "type": "style" }
      ]
    }
  }
}
```

| Field | Meaning |
| --- | --- |
| `version` | Manifest format. Refuse what you do not know; today that is `1`. |
| `app` | The application name, from your Suku config. |
| `entries` | One per tool. The key is the entry id. |
| `resourceUri` | The URI to register. Use it verbatim — the tool's metadata must name the same string. |
| `file` | The entry's HTML, relative to the build directory. |
| `assets` | Scripts and styles **in load order**. |
| `assetBaseUrl` | `null` when assets must be inlined; a URL when they are served (see below). |

Paths are relative to the build directory and use forward slashes. Resolve
them against that directory and reject anything that escapes it.

## What your server has to do

**1. Read the manifest** and refuse a `version` you do not support.

**2. Build one document per entry.** Take the entry's HTML and replace each
asset reference with the file's contents, in the order `assets` gives. The
order is recorded precisely so you do not have to parse the HTML to recover
it.

**3. Register each entry as a resource** at its `resourceUri`, served with
the MCP Apps media type:

```text
text/html;profile=mcp-app
```

**4. Point each tool at its resource** through the tool's `_meta`:

```json
{ "ui": { "resourceUri": "ui://project-management/analytics" } }
```

Register resources before tools. A tool pointing at a resource that was
never registered fails inside the host, which is the hardest place to
diagnose.

**5. Always return a text block** alongside `structuredContent`. It is what
the model reads, and what a host that cannot render the UI shows. It is not
a formality.

## The algorithm, in any language

Everything above is file reading and string replacement. There is no
framework in it, and no HTML parser:

```text
load(buildDir):
    manifest = readJson(buildDir + "/suku-manifest.json")
    reject unless manifest.version == 1

document(manifest, entryId):
    entry = manifest.entries[entryId]
    reject if entryId not in manifest.entries

    # Strategy A: assets are served, not inlined. Return the file as-is.
    if manifest.assetBaseUrl is not null:
        return read(buildDir, entry.file)

    html = read(buildDir, entry.file)

    # Read every asset BEFORE emitting anything, so a missing file fails
    # loudly instead of producing a half-built document.
    contents = {}
    for asset in entry.assets:
        contents[basename(asset.path)] = (asset.type, read(buildDir, asset.path))

    # Replace each <script src> and <link href> with the file's contents.
    # Match on the basename: the build emits hashed filenames, and the
    # href may carry a query string.
    used = {}
    for each <script src="URL"> or <link href="URL"> in html:
        name = basename(stripQuery(URL))

        if it is a <link> and not rel="stylesheet":
            drop it if rel="modulepreload"     # points at a file that is gone
            otherwise leave it untouched       # icons, manifests, preconnect

        if name not in contents: leave it untouched
        used.add(name)

        if type is "style": replace with <style>ESCAPED</style>
        else:               replace with <script type="module">ESCAPED</script>

    # The manifest and the build output must agree.
    reject if any asset was never used

    return html
```

Two details that are easy to get wrong and expensive to debug:

**Order comes from the manifest, not the HTML.** `entry.assets` records
load order precisely so you never have to parse the document to recover
it. Read the assets in that order.

**Resolve every path against the build directory, and reject what escapes
it.** The paths are relative and use forward slashes; a server that joins
them blindly will follow `../..` out of the directory.

## Four ways inlining goes wrong

These fail silently — a blank panel, nothing in the console — so they are
worth handling before you first run it:

| In the file | Why it breaks | Do |
| --- | --- | --- |
| `</script>` inside a JS string | Ends the inlined script early | Write `<\/script>`; it parses as the same string |
| `<!--` inside JS | Opens a comment that swallows the rest | Write `<\!--` |
| `</style>` inside CSS | Ends the style element | Encode it; CSS has no escape |
| `<link rel="modulepreload">` | Points at a file that is now gone | Drop the element |

Nothing else in the application's code is rewritten. The only change is
that each reference becomes the file's contents.

## Serving assets instead of inlining them

Set `assetBaseUrl` in your Suku config and the build emits references to
that origin instead. The manifest records it, and your server then serves
`index.html` as-is. This trades a self-contained document for a cache that
works across entries — and it means the host must be able to reach that
origin, so confirm its policy before depending on it.

With `assetBaseUrl` unset — the default — the document is self-contained
and the directory behind it never has to be reachable at all.

## A TypeScript server, end to end

```ts
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { loadManifest, toolMeta } from "./suku/index.js";
import { registerSukuResources } from "./suku/mcp.js";

const loaded = loadManifest("./dist");
const server = new McpServer({ name: loaded.manifest.app, version: "0.1.0" });

// Resources first: see step 4 above.
registerSukuResources(server, loaded);

registerAppTool(
  server,
  "greet",
  {
    title: "Greet someone",
    inputSchema: z.object({ name: z.string() }),
    _meta: toolMeta(loaded, "greeting", { visibility: ["model", "app"] }),
  },
  ({ name }) => ({
    content: [{ type: "text", text: `Hello, ${name}.` }],
    structuredContent: { message: `Hello, ${name}.` },
  }),
);
```

Copy `reference/server/src` into your project and the imports above work
as written. In another language, the same five steps apply; only the MCP
SDK changes.

## The same in Python

The contract is not TypeScript's. A complete inliner is about forty lines:

```python
import json, re
from pathlib import Path

REFERENCE = re.compile(
    r"""<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*</script>"""
    r"""|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>""",
    re.IGNORECASE,
)

def read(build: Path, rel: str) -> str:
    target = (build / rel).resolve()
    if not target.is_relative_to(build.resolve()):   # never follow ../.. out
        raise ValueError(f"{rel} escapes the build directory")
    return target.read_text(encoding="utf-8")

def document(build: Path, entry_id: str) -> str:
    manifest = json.loads((build / "suku-manifest.json").read_text())
    if manifest["version"] != 1:
        raise ValueError(f"unsupported manifest version {manifest['version']}")

    entry = manifest["entries"][entry_id]
    html = read(build, entry["file"])
    if manifest.get("assetBaseUrl"):
        return html                                   # Strategy A: served, not inlined

    # Read everything first, so a missing file fails before anything is emitted.
    assets = {Path(a["path"]).name: (a["type"], read(build, a["path"]))
              for a in entry["assets"]}
    used = set()

    def swap(match: re.Match) -> str:
        raw = match.group(0)
        url = match.group(1) or match.group(2)
        if match.group(2) is not None and not re.search(r'rel=["\']?stylesheet', raw, re.I):
            return "" if re.search(r'rel=["\']?modulepreload', raw, re.I) else raw
        name = Path(url.split("?")[0]).name
        if name not in assets:
            return raw
        used.add(name)
        kind, text = assets[name]
        if kind == "style":
            # CSS has no backslash escape for this; use the unicode escape.
            safe = re.sub(r"</style", r"\\3c /style", text, flags=re.I)
            return "<style>" + safe + "</style>"
        safe = re.sub(r"</script", r"<\\/script", text, flags=re.I)
        safe = safe.replace("<!--", r"<\!--")
        return '<script type="module">' + safe + "</script>"

    out = REFERENCE.sub(swap, html)
    missing = set(assets) - used
    if missing:                                       # manifest and build disagree
        raise ValueError(f"{entry_id} never references {', '.join(sorted(missing))}")
    return out
```

Register the returned string at `entry["resourceUri"]` with the media type
`text/html;profile=mcp-app`, and point your tool at it through
`_meta.ui.resourceUri`. That is the whole integration.

This is not a sketch: run it and the TypeScript reference over the same
build and the documents come out byte for byte identical, escaping and
all.
