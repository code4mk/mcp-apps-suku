import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import {
  Badge,
  DataTable,
  Failed,
  Frame,
  Loading,
  MetricCard,
  SearchBox,
  Section,
  SegmentedControl,
  StatusPill,
  type Column,
} from "@/components";
import { useFilters } from "@/lib/useFilters.js";
import type { Incident, Metric } from "@/types.js";

type Status = "all" | "open" | "mitigated" | "closed";

const COLUMNS: readonly Column<Incident>[] = [
  {
    key: "incident",
    header: "Incident",
    render: (row) => (
      <div className="min-w-0">
        <div className="truncate font-medium">{row.title}</div>
        <div className="text-faint mt-0.5 flex items-center gap-1.5 text-[11px]">
          <span className="num">{row.id}</span>
          <span aria-hidden="true">·</span>
          <span>{row.service}</span>
        </div>
      </div>
    ),
  },
  { key: "severity", header: "Severity", render: (row) => <Badge severity={row.severity} /> },
  { key: "status", header: "Status", render: (row) => <StatusPill status={row.status} /> },
  {
    key: "accounts",
    header: "Accounts",
    render: (row) => <span className="num">{row.affectedAccounts.toLocaleString("en-GB")}</span>,
    align: "end",
  },
  {
    key: "mtm",
    header: "Mitigated in",
    render: (row) =>
      row.minutesToMitigate === null ? (
        <span className="text-critical text-[12px]">ongoing</span>
      ) : (
        <span className="num">{row.minutesToMitigate}m</span>
      ),
    align: "end",
  },
  { key: "owner", header: "Owner", render: (row) => <span className="text-muted">{row.owner}</span> },
  {
    key: "opened",
    header: "Opened",
    render: (row) => <span className="num text-muted">{row.openedAt}</span>,
    align: "end",
  },
];

/**
 * Metrics, a filtered table, and a window switch.
 *
 * Initial data comes from the invocation; the window control makes
 * follow-up calls. Search and filtering happen in the UI, over data it
 * already has — a round trip per keystroke would be slower and would
 * make the UI useless whenever the server is slow.
 */
export function OverviewView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("get_overview");
  const { query, setQuery, filter, setFilter } = useFilters<Status>("all");

  const initial = invocation?.result?.structuredContent as
    | { metrics: Metric[]; incidents: Incident[]; window: string; generatedAt: string }
    | undefined;
  const refreshed = data?.structuredContent as typeof initial;
  const shown = refreshed ?? initial;

  const incidents = useMemo(() => {
    if (!shown) return [];
    const needle = query.trim().toLowerCase();
    return shown.incidents.filter((incident) => {
      const matchesFilter = filter === "all" || incident.status === filter;
      const matchesQuery =
        needle === "" ||
        incident.service.toLowerCase().includes(needle) ||
        incident.title.toLowerCase().includes(needle) ||
        incident.owner.toLowerCase().includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [shown, query, filter]);

  if (!shown && error) {
    return <Failed error={error} onRetry={() => void call({}).catch(() => undefined)} />;
  }
  if (!shown) {
    return (
      <Frame title="Operations" subtitle="Loading">
        <Loading what="the overview" rows={4} />
      </Frame>
    );
  }

  const open = shown.incidents.filter((incident) => incident.status === "open").length;

  return (
    <Frame
      title="Operations"
      subtitle={`${open} open · ${shown.incidents.length} incidents in the last ${shown.window}`}
      meta={`Updated ${shown.generatedAt}`}
      actions={
        <SegmentedControl
          legend="Time window"
          value={shown.window as "24h" | "7d" | "30d"}
          onChange={(window) => void call({ window }).catch(() => undefined)}
          options={[
            { value: "24h", label: "24h" },
            { value: "7d", label: "7d" },
            { value: "30d", label: "30d" },
          ]}
        />
      }
    >
      {error ? <Failed error={error} /> : null}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
        {shown.metrics.map((metric) => (
          <MetricCard key={metric.label} metric={metric} />
        ))}
      </div>

      <Section
        title="Incidents"
        description={`${incidents.length} of ${shown.incidents.length} shown`}
        actions={
          <SegmentedControl
            legend="Status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "open", label: "Open" },
              { value: "mitigated", label: "Mitigated" },
              { value: "closed", label: "Closed" },
            ]}
          />
        }
      >
        <div className="mb-2 flex items-center gap-2">
          <SearchBox
            label="Filter incidents"
            value={query}
            onChange={setQuery}
            placeholder="Search title, service or owner…"
          />
          {loading ? <span className="text-faint text-[11px]">Refreshing…</span> : null}
        </div>

        <DataTable
          caption="Incidents in the selected window"
          columns={COLUMNS}
          rows={incidents}
          rowKey={(row) => row.id}
          maxHeight={360}
          empty={
            shown.incidents.length === 0
              ? "No incidents in this window."
              : "No incidents match these filters."
          }
        />
      </Section>
    </Frame>
  );
}
