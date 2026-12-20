import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useMemo, type ReactNode } from "react";

import {
  Card,
  DataTable,
  Empty,
  Failed,
  Frame,
  Loading,
  Section,
  SegmentedControl,
  StackedBars,
  type Column,
  type StackRow,
} from "@/components";
import { formatAxis, formatValue } from "@/lib/format.js";
import type { RevenueRow } from "@/types.js";

type Plan = "all" | "free" | "team" | "enterprise";

const PLANS: readonly string[] = ["free", "team", "enterprise"];

const COLUMNS: readonly Column<RevenueRow>[] = [
  { key: "month", header: "Month", render: (row) => row.month },
  {
    key: "plan",
    header: "Plan",
    render: (row) => <span className="text-muted">{row.plan}</span>,
  },
  {
    key: "accounts",
    header: "Accounts",
    render: (row) => <span className="num">{row.accounts.toLocaleString("en-GB")}</span>,
    align: "end",
  },
  {
    key: "churned",
    header: "Churned",
    render: (row) => (
      <span className={`num ${row.churned > 0 ? "text-muted" : "text-faint"}`}>
        {row.churned === 0 ? "—" : row.churned}
      </span>
    ),
    align: "end",
  },
  {
    key: "amount",
    header: "Amount",
    render: (row) => (
      <span className="num font-medium">
        {row.amount === 0 ? "—" : formatValue(row.amount, "currency")}
      </span>
    ),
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
    | { rows: RevenueRow[]; total: number; accounts: number }
    | undefined;
  const refreshed = data?.structuredContent as typeof initial;
  const shown = refreshed ?? initial;

  const plan = useMemo<Plan>(() => {
    const input = (data ? undefined : invocation?.input) as { plan?: Plan } | undefined;
    return input?.plan ?? "all";
  }, [data, invocation]);

  /** One stack per month, so the chart reads left to right as time. */
  const stacks = useMemo<StackRow[]>(() => {
    if (!shown) return [];
    const byMonth = new Map<string, StackRow>();
    for (const row of shown.rows) {
      const existing = byMonth.get(row.month) ?? { label: row.month.slice(0, 3), parts: [] };
      byMonth.set(row.month, {
        label: existing.label,
        parts: [...existing.parts, { key: row.plan, value: row.amount }],
      });
    }
    return [...byMonth.values()];
  }, [shown]);

  if (!shown && error) {
    return <Failed error={error} onRetry={() => void call({}).catch(() => undefined)} />;
  }
  if (!shown) {
    return (
      <Frame title="Revenue" subtitle="Loading">
        <Loading what="revenue" rows={4} />
      </Frame>
    );
  }

  /*
   * Only series that actually have marks.
   *
   * The free plan bills nothing, so charting it draws a zero-height bar
   * and a legend swatch for a colour that never appears — which reads
   * as "free earned too little to see" rather than "free earns nothing".
   * The table below still lists every row, free included.
   */
  const keys = (plan === "all" ? PLANS : [plan]).filter((key) =>
    shown.rows.some((row) => row.plan === key && row.amount > 0),
  );

  return (
    <Frame
      title="Revenue"
      subtitle={`${formatValue(shown.total, "currency")} across ${shown.rows.length} rows`}
      meta={`${shown.accounts.toLocaleString("en-GB")} accounts`}
      actions={
        <SegmentedControl<Plan>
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
      }
    >
      {error ? <Failed error={error} /> : null}

      <Card className={loading ? "opacity-60" : ""}>
        {keys.length === 0 ? (
          <Empty>
            The {plan} plan bills nothing, so there is no revenue to chart. Its accounts are
            in the table below.
          </Empty>
        ) : (
          <StackedBars
            rows={stacks}
            keys={keys}
            caption="Monthly revenue by plan"
            format={(value) => formatValue(value, "currency")}
            formatAxis={(value) => formatAxis(value, "currency")}
          />
        )}
      </Card>

      {/*
       * The table is not a second opinion, it is the accessible one.
       * Four of the series colours sit under 3:1 against a light
       * surface, which the palette's relief rule allows only when the
       * figures are also readable as text. These are those figures.
       */}
      <Section title="Rows" description="The same numbers, exactly">
        <DataTable
          caption="Revenue by month and plan"
          columns={COLUMNS}
          rows={shown.rows}
          rowKey={(row) => `${row.month}-${row.plan}`}
          maxHeight={320}
          empty="No revenue for this plan."
        />
      </Section>
    </Frame>
  );
}
