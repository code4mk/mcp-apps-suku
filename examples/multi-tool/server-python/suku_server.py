"""Serve Suku build output from a Python MCP server.

Deliberately one file with no dependencies beyond the standard library,
so it can be copied into a project wholesale. Copying half of it is how
the ``</script>`` escaping below gets lost, and losing it produces a
blank page with nothing in the console to explain it.

The TypeScript equivalent is ``@code4mk-dev/mcp-suku-server``; the two must
behave identically.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable

SUPPORTED_MANIFEST_VERSION = 1
UI_MIME_TYPE = "text/html;profile=mcp-app"


class SukuServerError(RuntimeError):
    """Raised for any problem reading or serving a Suku build."""


@dataclass(frozen=True)
class SukuAsset:
    path: str
    type: str
    integrity: str | None = None


@dataclass(frozen=True)
class SukuEntry:
    dir: str
    file: str
    resource_uri: str
    assets: tuple[SukuAsset, ...]


@dataclass(frozen=True)
class SukuManifest:
    version: int
    app: str
    format: str
    asset_base_url: str | None
    entries: dict[str, SukuEntry]
    mock: bool
    root: Path

    def entry(self, entry_id: str) -> SukuEntry:
        try:
            return self.entries[entry_id]
        except KeyError:
            known = ", ".join(sorted(self.entries)) or "none"
            raise SukuServerError(
                f'No entry "{entry_id}" in the manifest. Known entries: {known}.'
            ) from None


def load_manifest(out_dir: str | Path) -> SukuManifest:
    """Read ``suku-manifest.json`` from a build directory.

    The version is checked on read: a server that starts against output
    it cannot serve should fail at boot, not on the first tool call in
    front of a user.
    """
    root = Path(out_dir).resolve()
    path = root / "suku-manifest.json"

    if not path.is_file():
        raise SukuServerError(
            f"No suku-manifest.json in {root}. Run `suku build` first, "
            f"or point at the build output."
        )

    try:
        raw: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as cause:
        raise SukuServerError(f"{path} is not valid JSON.") from cause

    version = raw.get("version")
    if version != SUPPORTED_MANIFEST_VERSION:
        raise SukuServerError(
            f"Manifest version {version!r} is not supported; this helper reads "
            f"version {SUPPORTED_MANIFEST_VERSION}."
        )

    entries = {
        entry_id: SukuEntry(
            dir=value["dir"],
            file=value["file"],
            resource_uri=value["resourceUri"],
            assets=tuple(
                SukuAsset(
                    path=asset["path"],
                    type=asset["type"],
                    integrity=asset.get("integrity"),
                )
                for asset in value.get("assets", [])
            ),
        )
        for entry_id, value in raw.get("entries", {}).items()
    }

    manifest = SukuManifest(
        version=version,
        app=raw["app"],
        format=raw.get("format", "independent"),
        asset_base_url=raw.get("assetBaseUrl"),
        entries=entries,
        mock=bool(raw.get("mock", False)),
        root=root,
    )

    if manifest.mock:
        import warnings

        warnings.warn(
            f'{path} is flagged "mock": true. This build runs on fixtures '
            f"and is not a production artifact.",
            stacklevel=2,
        )

    return manifest


def _resolve(manifest: SukuManifest, relative_path: str) -> Path:
    """Resolve a manifest path, refusing anything that escapes the build."""
    candidate = Path(relative_path)
    if candidate.is_absolute():
        raise SukuServerError(f'Manifest path "{relative_path}" must be relative.')

    full = (manifest.root / candidate).resolve()
    if full != manifest.root and manifest.root not in full.parents:
        raise SukuServerError(
            f'Manifest path "{relative_path}" escapes the build directory.'
        )
    return full


def read_asset(manifest: SukuManifest, relative_path: str) -> str:
    path = _resolve(manifest, relative_path)
    if not path.is_file():
        # Partial output is worse than none: a document missing its
        # script renders blank with nothing to explain it.
        raise SukuServerError(
            f'Asset "{relative_path}" is listed in the manifest but missing from '
            f"the build. Rebuild rather than serving a partial document."
        )
    return path.read_text(encoding="utf-8")


def escape_for_script(code: str) -> str:
    """Neutralise sequences that would end the script element.

    A bundled string literal containing ``</script>`` truncates the
    inlined script; ``<!--`` opens a comment that swallows the rest.
    Both replacements are inert to JavaScript: ``<\\/script>`` and
    ``<\\!--`` parse as the original strings.
    """
    code = re.sub(r"</script", r"<\\/script", code, flags=re.IGNORECASE)
    return code.replace("<!--", "<\\!--")


def escape_for_style(css: str) -> str:
    """``</style>`` ends a style element; CSS has no escape, so encode it."""
    return re.sub(r"</style", r"\\3c /style", css, flags=re.IGNORECASE)


_REFERENCE = re.compile(
    r"""<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*</script>"""
    r"""|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>""",
    re.IGNORECASE,
)


def _basename(url: str) -> str:
    return url.split("?")[0].split("#")[0].rsplit("/", 1)[-1]


def inline_entry(manifest: SukuManifest, entry_id: str) -> str:
    """Build one self-contained document for an entry.

    Asset order comes from the manifest, not from re-parsing the HTML:
    the manifest records load order precisely so a server need not
    reimplement HTML parsing to get it right. Nothing in the
    application's own code is rewritten.
    """
    entry = manifest.entry(entry_id)

    if manifest.asset_base_url:
        raise SukuServerError(
            f'Entry "{entry_id}" was built for Strategy A '
            f"(assetBaseUrl {manifest.asset_base_url}); its assets are served over "
            f"HTTP and must not be inlined. Use resource_html() instead."
        )

    html = read_asset(manifest, entry.file)

    # Read everything first, so a missing file fails before any output.
    contents: dict[str, tuple[SukuAsset, str]] = {
        _basename(asset.path): (asset, read_asset(manifest, asset.path))
        for asset in entry.assets
    }
    used: set[str] = set()

    def replace(match: re.Match[str]) -> str:
        raw = match.group(0)
        url = match.group(1) or match.group(2)
        if not url:
            return raw

        if match.group(2) is not None:
            if re.search(r"""rel=["']?modulepreload""", raw, re.IGNORECASE):
                return ""  # Its target is about to disappear.
            if not re.search(r"""rel=["']?stylesheet""", raw, re.IGNORECASE):
                return raw

        name = _basename(url)
        found = contents.get(name)
        if found is None:
            return raw

        asset, text = found
        used.add(name)
        if asset.type == "style":
            return f"<style>{escape_for_style(text)}</style>"
        return f'<script type="module">{escape_for_script(text)}</script>'

    result = _REFERENCE.sub(replace, html)

    unused = sorted(set(contents) - used)
    if unused:
        raise SukuServerError(
            f'Entry "{entry_id}" lists {", ".join(unused)} in the manifest, but the '
            f"document does not reference them. The manifest and the build output "
            f"disagree; rebuild rather than serving an incomplete document."
        )

    return result


def resource_html(manifest: SukuManifest, entry_id: str) -> str:
    """The document as built, for Strategy A (assets served over HTTP)."""
    return read_asset(manifest, manifest.entry(entry_id).file)


def document_for(manifest: SukuManifest, entry_id: str) -> str:
    """One document per entry, whichever strategy the build used."""
    if manifest.asset_base_url:
        return resource_html(manifest, entry_id)
    return inline_entry(manifest, entry_id)


def resource_domains(
    manifest: SukuManifest, extra: Iterable[str] = ()
) -> list[str]:
    """Origins the resource CSP must permit.

    Under Strategy A this is not optional. The iframe's permission comes
    from this CSP; CORS headers from the asset origin are a separate
    control, and the host's own allowlist is a third. Getting one right
    and missing another produces the same blank frame.
    """
    domains = set(extra)
    if manifest.asset_base_url:
        from urllib.parse import urlsplit

        parts = urlsplit(manifest.asset_base_url)
        if not parts.scheme or not parts.netloc:
            raise SukuServerError(
                f"The manifest's assetBaseUrl {manifest.asset_base_url!r} is not a "
                f"valid URL, so the resource CSP cannot name its origin."
            )
        domains.add(f"{parts.scheme}://{parts.netloc}")
    return sorted(domains)
