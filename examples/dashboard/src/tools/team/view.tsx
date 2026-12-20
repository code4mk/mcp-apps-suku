import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import {
  DataTable,
  Frame,
  Loading,
  SearchBox,
  useFilters,
  type Column,
} from "../../shared/ui.jsx";
import type { TeamMember } from "../../types.js";

const COLUMNS: readonly Column<TeamMember>[] = [
  { key: "name", header: "Name", render: (row) => row.name },
  { key: "role", header: "Role", render: (row) => row.role },
  {
    key: "oncall",
    header: "On call",
    render: (row) => (row.onCall ? <span className="text-up text-xs">on call</span> : "—"),
  },
  {
    key: "incidents",
    header: "Incidents",
    render: (row) => String(row.incidents),
    align: "end",
  },
];

/** The simplest of the three: one call's data, searched in the UI. */
export function TeamView(): ReactNode {
  const invocation = useToolInvocation();
  const { query, setQuery } = useFilters<"all">("all");

  const data = invocation?.result?.structuredContent as
    | { members: TeamMember[] }
    | undefined;

  const members = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    if (needle === "") return data.members;
    return data.members.filter(
      (member) =>
        member.name.toLowerCase().includes(needle) ||
        member.role.toLowerCase().includes(needle),
    );
  }, [data, query]);

  if (!data) return <Loading what="the team" />;

  const onCall = data.members.filter((member) => member.onCall).length;

  return (
    <Frame title="Team" subtitle={`${data.members.length} people · ${onCall} on call`}>
      <SearchBox label="Find someone" value={query} onChange={setQuery} placeholder="Name or role" />
      <DataTable
        caption="Team members"
        columns={COLUMNS}
        rows={members}
        rowKey={(row) => row.id}
        empty={data.members.length === 0 ? "No one here yet." : "Nobody matches that."}
      />
    </Frame>
  );
}
