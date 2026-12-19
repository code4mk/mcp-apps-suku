"""A FastMCP server over Suku build output.

Verified against fastmcp 4.2.10, which has native MCP Apps support:
``AppConfig`` carries the resource URI, visibility and CSP, and
``UI_MIME_TYPE`` is the MCP Apps media type. Nothing here reimplements
that metadata by hand.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from fastmcp import FastMCP
from fastmcp.apps import UI_MIME_TYPE, AppConfig, ResourceCSP
from fastmcp.tools import ToolResult
from mcp_types import TextContent

sys.path.insert(0, str(Path(__file__).parent))

from suku_server import (  # noqa: E402
    SukuServerError,
    document_for,
    load_manifest,
    resource_domains,
)

OUT_DIR = Path(__file__).resolve().parent.parent / "dist"

try:
    MANIFEST = load_manifest(OUT_DIR)
except SukuServerError as error:
    raise SystemExit(f"[suku] {error}\nRun `pnpm build` in examples/multi-tool first.")

mcp = FastMCP(MANIFEST.app)

# ---------------------------------------------------------------------------
# The demo dataset. In a real server this comes from a database; it is
# duplicated here so the example runs with nothing else installed.
# ---------------------------------------------------------------------------

PROJECTS = [
    {"id": "p-1", "name": "Atlas", "status": "active", "owner": "ren", "openTickets": 3},
    {"id": "p-2", "name": "Borealis", "status": "paused", "owner": "kai", "openTickets": 1},
    {"id": "p-3", "name": "Cirrus", "status": "done", "owner": "ren", "openTickets": 0},
]

TICKETS = [
    {"id": "t-1", "projectId": "p-1", "title": "Search times out", "priority": "high"},
    {"id": "t-2", "projectId": "p-1", "title": "Export loses column order", "priority": "normal"},
    {"id": "t-3", "projectId": "p-2", "title": "Stale avatar cache", "priority": "low"},
]

CUSTOMERS = [
    {"id": "c-1", "name": "Northwind", "plan": "enterprise"},
    {"id": "c-2", "name": "Tasman", "plan": "team"},
]


def _csp() -> ResourceCSP | None:
    """Permit the asset origin, when the build serves assets over HTTP."""
    domains = resource_domains(MANIFEST)
    return ResourceCSP(resource_domains=domains) if domains else None


def _register_ui(entry_id: str) -> None:
    """Register one entry's UI resource.

    The document is built on read: under Strategy B the assets are
    inlined when the host asks, which keeps the build artifact per-tool.
    """
    entry = MANIFEST.entry(entry_id)

    # A closure, not a default argument: FastMCP reads a parameter as a
    # URI template placeholder and would reject a resource without one.
    @mcp.resource(
        entry.resource_uri,
        name=entry_id,
        mime_type=UI_MIME_TYPE,
        app=AppConfig(csp=_csp(), prefers_border=True),
    )
    def read_ui() -> str:
        return document_for(MANIFEST, entry_id)


for _entry_id in sorted(MANIFEST.entries):
    _register_ui(_entry_id)


def _uri(entry_id: str) -> str:
    return MANIFEST.entry(entry_id).resource_uri


# ---------------------------------------------------------------------------
# Tools. Every one returns structured content for the UI and text for
# clients that cannot render it — including the model, which reads the
# text to decide what to do next.
#
# ToolResult carries the two independently. Returning a plain dict would
# serialise the whole thing as JSON into the text block, which is not a
# summary a model or a text-only client can use.
# ---------------------------------------------------------------------------


def _result(summary: str, structured: dict) -> ToolResult:
    return ToolResult(
        content=[TextContent(type="text", text=summary)],
        structured_content=structured,
    )


@mcp.tool(
    name="get_projects",
    description="List projects, optionally filtered by status.",
    app=AppConfig(resource_uri=_uri("projects"), visibility=["model", "app"]),
)
def get_projects(status: str | None = None) -> ToolResult:
    projects = [p for p in PROJECTS if status is None or p["status"] == status]
    summary = (
        "\n".join(
            f"{p['name']} ({p['status']}, owner {p['owner']}, {p['openTickets']} open)"
            for p in projects
        )
        or "No projects match."
    )
    return _result(summary, {"projects": projects})


@mcp.tool(
    name="get_tickets",
    description="List open tickets, optionally for one project.",
    app=AppConfig(resource_uri=_uri("tickets"), visibility=["model", "app"]),
)
def get_tickets(project_id: str | None = None) -> ToolResult:
    tickets = [t for t in TICKETS if project_id is None or t["projectId"] == project_id]
    summary = (
        "\n".join(f"[{t['priority']}] {t['title']}" for t in tickets) or "No tickets match."
    )
    return _result(summary, {"tickets": tickets})


@mcp.tool(
    name="get_analytics",
    description="Counts across all projects. Called by the analytics view.",
    # App-only: the UI refreshes this and the model has no reason to call
    # it, so offering it adds a choice that can only be made wrongly.
    app=AppConfig(resource_uri=_uri("analytics"), visibility=["app"]),
)
def get_analytics() -> ToolResult:
    active = sum(1 for p in PROJECTS if p["status"] == "active")
    return _result(
        f"{len(PROJECTS)} projects, {active} active, {len(TICKETS)} open tickets.",
        {
            "totalProjects": len(PROJECTS),
            "activeProjects": active,
            "openTickets": len(TICKETS),
        },
    )


@mcp.tool(
    name="get_customers",
    description="List customers and their plans.",
    app=AppConfig(resource_uri=_uri("customers"), visibility=["model", "app"]),
)
def get_customers() -> ToolResult:
    return _result(
        "\n".join(f"{c['name']} ({c['plan']})" for c in CUSTOMERS),
        {"customers": CUSTOMERS},
    )


if __name__ == "__main__":
    print(
        f"[suku] {MANIFEST.app}: {len(MANIFEST.entries)} UI resources "
        f"({', '.join(sorted(MANIFEST.entries))})",
        file=sys.stderr,
    )
    mcp.run()
