import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import {
  Avatar,
  DataTable,
  Frame,
  LoadBar,
  Loading,
  SearchBox,
  Section,
  SegmentedControl,
  type Column,
} from "@/components";
import { useFilters } from "@/lib/useFilters.js";
import type { TeamMember } from "@/types.js";

type Shift = "all" | "oncall";

const COLUMNS: readonly Column<TeamMember>[] = [
  {
    key: "name",
    header: "Name",
    render: (row) => (
      <div className="flex items-center gap-2">
        <Avatar name={row.name} />
        <div className="min-w-0">
          <div className="truncate font-medium">{row.name}</div>
          <div className="text-faint text-[11px]">{row.role}</div>
        </div>
      </div>
    ),
  },
  { key: "region", header: "Region", render: (row) => <span className="text-muted">{row.region}</span> },
  {
    key: "oncall",
    header: "On call",
    render: (row) =>
      row.onCall ? (
        <span className="border-good/40 text-up bg-good/10 inline-flex items-center gap-1.5 rounded-full border px-2 py-px text-[11px] font-medium">
          <span className="bg-good inline-block h-1.5 w-1.5 rounded-full" aria-hidden="true" />
          on call
        </span>
      ) : (
        <span className="text-faint">—</span>
      ),
  },
  { key: "load", header: "Review load", render: (row) => <LoadBar value={row.load} /> },
  {
    key: "incidents",
    header: "Incidents",
    render: (row) => <span className="num">{row.incidents}</span>,
    align: "end",
  },
];

/** The simplest of the three: one call's data, searched in the UI. */
export function TeamView(): ReactNode {
  const invocation = useToolInvocation();
  const { query, setQuery, filter, setFilter } = useFilters<Shift>("all");

  const data = invocation?.result?.structuredContent as { members: TeamMember[] } | undefined;

  const members = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    return data.members.filter((member) => {
      const matchesShift = filter === "all" || member.onCall;
      const matchesQuery =
        needle === "" ||
        member.name.toLowerCase().includes(needle) ||
        member.role.toLowerCase().includes(needle) ||
        member.region.toLowerCase().includes(needle);
      return matchesShift && matchesQuery;
    });
  }, [data, query, filter]);

  if (!data) {
    return (
      <Frame title="Team" subtitle="Loading">
        <Loading what="the team" rows={5} />
      </Frame>
    );
  }

  const onCall = data.members.filter((member) => member.onCall).length;
  const incidents = data.members.reduce((sum, member) => sum + member.incidents, 0);

  return (
    <Frame
      title="Team"
      subtitle={`${data.members.length} people · ${onCall} on call`}
      meta={`${incidents} incidents handled`}
      actions={
        <SegmentedControl<Shift>
          legend="Shift"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Everyone" },
            { value: "oncall", label: "On call" },
          ]}
        />
      }
    >
      <Section title="People" description={`${members.length} of ${data.members.length} shown`}>
        <div className="mb-2 flex items-center gap-2">
          <SearchBox
            label="Find someone"
            value={query}
            onChange={setQuery}
            placeholder="Name, role or region…"
          />
        </div>
        <DataTable
          caption="Team members"
          columns={COLUMNS}
          rows={members}
          rowKey={(row) => row.id}
          maxHeight={420}
          empty={data.members.length === 0 ? "No one here yet." : "Nobody matches that."}
        />
      </Section>
    </Frame>
  );
}
