import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import { Badge, DataTable, Failed, FilterGroup, Frame, Loading, MetricCard, SearchBox, type Column, useFilters } from "../../shared/ui.jsx";
import type { Incident, Metric } from "../../types.js";

type Status = "all" | "open" | "mitigated" | "closed";

const COLUMNS: readonly Column<Incident>[] = [
  { key: "service", header: "Service", render: (row) => row.service },
  {
    key: "severity",
    header: "Severity",
    render: (row) => <Badge severity={row.severity} />,
  },
  { key: "status", header: "Status", render: (row) => row.status },
  { key: "owner", header: "Owner", render: (row) => row.owner },
  { key: "opened", header: "Opened", render: (row) => row.openedAt, align: "end" },
];

/**
 * Metrics, a filtered table, and a refresh.
 *
 * Initial data comes from the invocation; the window buttons are
 * follow-up calls. Search and filtering happen in the UI, over data it
 * already has — a round trip per keystroke would be slower and would
 * make the UI useless whenever the server is slow.
 */
export function OverviewView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("get_overview");
  const { query, setQuery, filter, setFilter } = useFilters<Status>("all");

  const initial = invocation?.result?.structuredContent as
    | { metrics: Metric[]; incidents: Incident[]; window: string }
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
        incident.owner.toLowerCase().includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [shown, query, filter]);

  if (!shown && loading) return <Loading what="the overview" />;
  if (!shown && error) {
    return <Failed error={error} onRetry={() => void call({}).catch(() => undefined)} />;
  }
  if (!shown) return <Loading what="the overview" />;

  return (
    <Frame
      title="Operations"
      subtitle={`Last ${shown.window}`}
      actions={
        <>
          {(["24h", "7d", "30d"] as const).map((window) => (
            <button
              key={window}
              type="button"
              className="border-line text-ink mt-0 cursor-pointer rounded border bg-transparent px-2.5 py-[5px]"
              disabled={loading || window === shown.window}
              onClick={() => void call({ window }).catch(() => undefined)}
            >
              {window}
            </button>
          ))}
        </>
      }
    >
      {error ? <Failed error={error} /> : null}

      <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2.5">
        {shown.metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </div>

      <SearchBox
        label="Filter incidents"
        value={query}
        onChange={setQuery}
        placeholder="Service or owner"
      />

      <FilterGroup<Status>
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

      <DataTable
        caption="Incidents"
        columns={COLUMNS}
        rows={incidents}
        rowKey={(row) => row.id}
        empty={
          shown.incidents.length === 0
            ? "No incidents in this window."
            : "No incidents match these filters."
        }
      />
    </Frame>
  );
}
