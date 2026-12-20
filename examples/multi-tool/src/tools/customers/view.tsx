import { useHostContext, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Customer } from "@/data.js";
import { Avatar, Empty, Frame, List, Pill, row } from "@/components";

const HEALTH = {
  good: "good",
  watch: "warn",
  risk: "bad",
} as const;

/** Also shows reading host context, which every host provides differently. */
export function Customers(): ReactNode {
  const invocation = useToolInvocation();
  const host = useHostContext();
  const customers = (invocation?.result?.structuredContent as { customers?: Customer[] })
    ?.customers;

  if (!customers) return <Empty>Open this from the customers tool.</Empty>;
  if (customers.length === 0) return <Empty>No customers yet.</Empty>;

  /*
   * The host's locale, where it sends one.
   *
   * Money formatted in the developer's locale rather than the reader's
   * is the kind of detail that looks fine in every screenshot taken by
   * the person who wrote it.
   */
  const money = new Intl.NumberFormat(host?.locale ?? "en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  });

  const mrr = customers.reduce((sum, customer) => sum + customer.mrr, 0);
  const seats = customers.reduce((sum, customer) => sum + customer.seats, 0);

  return (
    <Frame
      title="Customers"
      subtitle={`${customers.length} accounts · ${seats.toLocaleString(host?.locale ?? "en-GB")} seats`}
      meta={`${money.format(mrr)} MRR`}
    >
      <List>
        {customers.map((customer) => (
          <li className={row} key={customer.id}>
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar name={customer.name} />
              <div className="min-w-0">
                <div className="truncate font-medium">{customer.name}</div>
                <div className="text-faint text-[11px]">
                  {customer.plan} · {customer.seats} seats · since {customer.since}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="font-mono text-[12px] tabular-nums">
                {customer.mrr === 0 ? "—" : money.format(customer.mrr)}
              </span>
              <Pill tone={HEALTH[customer.health]}>{customer.health}</Pill>
            </div>
          </li>
        ))}
      </List>
    </Frame>
  );
}
