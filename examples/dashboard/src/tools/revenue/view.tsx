import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import {
  DataTable,
  Failed,
  FilterGroup,
  Frame,
  Loading,
  formatValue,
  type Column,
} from "../../shared/ui.jsx";
import type { RevenueRow } from "../../types.js";

type Plan = "all" | "free" | "team" | "enterprise";

const COLUMNS: readonly Column<RevenueRow>[] = [
  { key: "month", header: "Month", render: (row) => row.month },
  { key: "plan", header: "Plan", render: (row) => row.plan },
  {
    key: "accounts",
    header: "Accounts",
    render: (row) => formatValue(row.accounts, "count"),
    align: "end",
  },
  {
    key: "amount",
    header: "Amount",
    render: (row) => formatValue(row.amount, "currency"),
    align: "end",
  },
];

/**
 * Server-side filtering, unlike the overview.
 *
 * Changing the plan is a new tool call, because the server holds rows
 * this UI never received. Which filtering belongs where is a real
 * decision: filter in the UI when it already has the data, and on the
 * server when it does not.
 */
export function RevenueView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("get_revenue");

  const initial = invocation?.result?.structuredContent as
    | { rows: RevenueRow[]; total: number }
    | undefined;
  const refreshed = data?.structuredContent as typeof initial;
  const shown = refreshed ?? initial;

  const plan = useMemo<Plan>(() => {
    const input = (data ? undefined : invocation?.input) as
      | { plan?: Plan }
      | undefined;
    return input?.plan ?? "all";
  }, [data, invocation]);

  if (!shown && error) {
    return <Failed error={error} onRetry={() => void call({}).catch(() => undefined)} />;
  }
  if (!shown) return <Loading what="revenue" />;

  return (
    <Frame
      title="Revenue"
      subtitle={`${formatValue(shown.total, "currency")} across ${shown.rows.length} rows`}
    >
      {error ? <Failed error={error} /> : null}

      <FilterGroup<Plan>
        legend="Plan"
        value={plan}
        onChange={(next) => {
          void call(next === "all" ? {} : { plan: next }).catch(() => undefined);
        }}
        options={[
          { value: "all", label: "All" },
          { value: "free", label: "Free" },
          { value: "team", label: "Team" },
          { value: "enterprise", label: "Enterprise" },
        ]}
      />

      {loading ? <Loading what="revenue" /> : null}

      <DataTable
        caption="Revenue by month and plan"
        columns={COLUMNS}
        rows={shown.rows}
        rowKey={(row) => `${row.month}-${row.plan}`}
        empty="No revenue for this plan."
      />
    </Frame>
  );
}
