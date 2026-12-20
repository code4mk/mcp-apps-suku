import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Analytics } from "@/data.js";
import { Failed, Frame, Loading, Section, Stat } from "@/components";

const money = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

/**
 * Initial data from the invocation, refreshed on demand.
 *
 * `useMcpTool` is for follow-up calls like this one, never for the
 * first load.
 */
export function AnalyticsView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("get_analytics");

  const initial = invocation?.result?.structuredContent as Analytics | undefined;
  const refreshed = data?.structuredContent as Analytics | undefined;
  const shown = refreshed ?? initial;

  return (
    <Frame
      title="Analytics"
      subtitle="Across every project and customer"
      actions={
        <button
          type="button"
          className="border-line text-ink border bg-transparent"
          onClick={() => void call({}).catch(() => undefined)}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      }
    >
      {error ? <Failed error={error} /> : null}

      {shown ? (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2.5">
            <Stat
              label="Projects"
              value={String(shown.totalProjects)}
              hint={`${shown.activeProjects} active`}
            />
            <Stat
              label="Open tickets"
              value={String(shown.openTickets)}
              hint={`${shown.highPriority} high priority`}
            />
            <Stat label="Customers" value={String(shown.customers)} />
            <Stat label="MRR" value={money.format(shown.mrr)} hint="Recurring, this month" />
          </div>

          <Section title="How this reads" description="The same figures, in a sentence">
            <p className="text-muted border-line bg-raised m-0 rounded-lg border p-3 text-[12px]">
              {shown.activeProjects} of {shown.totalProjects} projects are active, carrying{" "}
              {shown.openTickets} open tickets between them — {shown.highPriority} of those marked
              high priority.
            </p>
          </Section>
        </>
      ) : (
        <Loading rows={2} />
      )}
    </Frame>
  );
}
