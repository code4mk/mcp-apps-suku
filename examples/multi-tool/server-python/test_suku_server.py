"""Tests for the Python inlining helper.

The TypeScript helper has the same tests; the two must behave
identically, so a change to one that is not mirrored shows up here.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from suku_server import (
    SukuServerError,
    document_for,
    escape_for_script,
    escape_for_style,
    inline_entry,
    load_manifest,
    resource_domains,
    resource_html,
)

SIMPLE_HTML = """<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <script type="module" src="./assets/index-aaa.js"></script>
    <link rel="stylesheet" href="./assets/index-bbb.css">
  </head>
  <body><div id="root"></div></body>
</html>
"""


def manifest_dict(**overrides: object) -> dict:
    base = {
        "version": 1,
        "app": "demo",
        "format": "independent",
        "assetBaseUrl": None,
        "entries": {
            "projects": {
                "dir": "apps/projects",
                "file": "apps/projects/index.html",
                "resourceUri": "ui://demo/projects",
                "assets": [
                    {"path": "apps/projects/assets/index-aaa.js", "type": "script"},
                    {"path": "apps/projects/assets/index-bbb.css", "type": "style"},
                ],
            }
        },
    }
    base.update(overrides)
    return base


def write_build(tmp_path: Path, manifest: dict, files: dict[str, str]):
    (tmp_path / "suku-manifest.json").write_text(json.dumps(manifest, indent=2))
    for path, contents in files.items():
        full = tmp_path / path
        full.parent.mkdir(parents=True, exist_ok=True)
        full.write_text(contents)
    return load_manifest(tmp_path)


SIMPLE_FILES = {
    "apps/projects/index.html": SIMPLE_HTML,
    "apps/projects/assets/index-aaa.js": 'console.log("hello");\n',
    "apps/projects/assets/index-bbb.css": "#root { color: red; }\n",
}


@pytest.fixture
def build(tmp_path: Path):
    return write_build(tmp_path, manifest_dict(), dict(SIMPLE_FILES))


def test_produces_document_with_no_external_references(build):
    html = inline_entry(build, "projects")
    assert "src=" not in html
    assert "stylesheet" not in html
    assert "assets/" not in html


def test_inlines_script_and_stylesheet(build):
    html = inline_entry(build, "projects")
    assert 'console.log("hello");' in html
    assert "#root { color: red; }" in html


def test_changes_nothing_else(build):
    html = inline_entry(build, "projects")
    assert "<!DOCTYPE html>" in html
    assert '<html lang="en">' in html
    assert '<div id="root"></div>' in html


def test_is_deterministic(build):
    assert inline_entry(build, "projects") == inline_entry(build, "projects")


def test_survives_closing_script_literal(tmp_path: Path):
    """The failure this prevents is silent: a blank page, empty console."""
    files = dict(SIMPLE_FILES)
    files["apps/projects/assets/index-aaa.js"] = (
        'const marker = "</script><h1>escaped</h1>";\n'
    )
    build = write_build(tmp_path, manifest_dict(), files)
    html = inline_entry(build, "projects")

    assert '"</script>' not in html
    assert "<\\/script>" in html
    assert html.lower().count("<script") == 1
    assert html.lower().count("</script>") == 1


def test_neutralises_comment_opener(tmp_path: Path):
    files = dict(SIMPLE_FILES)
    files["apps/projects/assets/index-aaa.js"] = 'const s = "<!--";\n'
    build = write_build(tmp_path, manifest_dict(), files)
    assert "<\\!--" in inline_entry(build, "projects")


def test_neutralises_closing_style(tmp_path: Path):
    files = dict(SIMPLE_FILES)
    files["apps/projects/assets/index-bbb.css"] = '#root::after { content: "</style>"; }\n'
    build = write_build(tmp_path, manifest_dict(), files)
    html = inline_entry(build, "projects")

    assert '"</style>"' not in html
    assert html.lower().count("</style>") == 1


def test_fails_loudly_on_missing_asset(tmp_path: Path):
    files = {k: v for k, v in SIMPLE_FILES.items() if "index-aaa" not in k}
    build = write_build(tmp_path, manifest_dict(), files)

    with pytest.raises(SukuServerError, match="missing"):
        inline_entry(build, "projects")


def test_fails_when_manifest_and_document_disagree(tmp_path: Path):
    files = dict(SIMPLE_FILES)
    files["apps/projects/index.html"] = "<!DOCTYPE html><html><body></body></html>"
    build = write_build(tmp_path, manifest_dict(), files)

    with pytest.raises(SukuServerError, match="disagree"):
        inline_entry(build, "projects")


def test_names_known_entries(build):
    with pytest.raises(SukuServerError, match="Known entries: projects"):
        inline_entry(build, "nope")


def test_drops_modulepreload(tmp_path: Path):
    files = dict(SIMPLE_FILES)
    files["apps/projects/index.html"] = SIMPLE_HTML.replace(
        "<link rel=",
        '<link rel="modulepreload" href="./assets/index-aaa.js">\n    <link rel=',
    )
    build = write_build(tmp_path, manifest_dict(), files)
    html = inline_entry(build, "projects")

    assert "modulepreload" not in html
    assert "assets/" not in html


def test_uses_manifest_asset_list_not_the_html(tmp_path: Path):
    manifest = manifest_dict()
    manifest["entries"]["projects"]["assets"] = [
        {"path": "apps/projects/assets/index-aaa.js", "type": "script"}
    ]
    build = write_build(tmp_path, manifest, dict(SIMPLE_FILES))
    html = inline_entry(build, "projects")

    assert 'console.log("hello");' in html
    assert 'href="./assets/index-bbb.css"' in html


def test_rejects_unsupported_version(tmp_path: Path):
    with pytest.raises(SukuServerError, match="not supported"):
        write_build(tmp_path, manifest_dict(version=2), dict(SIMPLE_FILES))


def test_rejects_missing_manifest(tmp_path: Path):
    with pytest.raises(SukuServerError, match="suku build"):
        load_manifest(tmp_path)


def test_rejects_invalid_json(tmp_path: Path):
    (tmp_path / "suku-manifest.json").write_text("{ not json")
    with pytest.raises(SukuServerError, match="not valid JSON"):
        load_manifest(tmp_path)


def test_warns_about_a_mock_build(tmp_path: Path):
    with pytest.warns(UserWarning, match="not a production artifact"):
        write_build(tmp_path, manifest_dict(mock=True), dict(SIMPLE_FILES))


def test_refuses_path_escaping_the_build(tmp_path: Path):
    manifest = manifest_dict()
    manifest["entries"]["projects"]["file"] = "../../etc/passwd"
    build = write_build(tmp_path, manifest, dict(SIMPLE_FILES))

    with pytest.raises(SukuServerError, match="escapes"):
        inline_entry(build, "projects")


class TestStrategyA:
    @pytest.fixture
    def remote(self, tmp_path: Path):
        return write_build(
            tmp_path,
            manifest_dict(assetBaseUrl="https://cdn.example.com/demo/"),
            dict(SIMPLE_FILES),
        )

    def test_refuses_to_inline(self, remote):
        with pytest.raises(SukuServerError, match="must not be inlined"):
            inline_entry(remote, "projects")

    def test_serves_the_document_as_built(self, remote):
        assert "./assets/index-aaa.js" in resource_html(remote, "projects")

    def test_document_for_picks_by_strategy(self, remote, build):
        assert "src=" in document_for(remote, "projects")
        assert "src=" not in document_for(build, "projects")

    def test_names_the_asset_origin_for_the_csp(self, remote):
        assert resource_domains(remote) == ["https://cdn.example.com"]

    def test_merges_extra_domains(self, remote):
        assert resource_domains(remote, ["https://fonts.example.com"]) == [
            "https://cdn.example.com",
            "https://fonts.example.com",
        ]


class TestEscaping:
    def test_is_inert_to_javascript(self):
        # The escaped forms must parse back to the originals.
        assert json.loads(escape_for_script('"</script>"').replace("\\/", "/")) == (
            "</script>"
        )

    def test_leaves_ordinary_content_alone(self):
        assert escape_for_script("const x = 1 < 2;") == "const x = 1 < 2;"
        assert escape_for_style("a { color: red }") == "a { color: red }"

    def test_is_case_insensitive(self):
        assert "<\\/script" in escape_for_script("</SCRIPT>")
        assert "\\3c /style" in escape_for_style("</STYLE>")


def test_strategy_b_needs_no_domains(build):
    assert resource_domains(build) == []
