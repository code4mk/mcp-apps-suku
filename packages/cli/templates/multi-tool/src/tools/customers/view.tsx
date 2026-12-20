import { useHostContext, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Customer } from "../../data.js";
import { Empty, Frame, row } from "../../shared/App.jsx";

/** Also shows reading host context, which every host provides differently. */
export function Customers(): ReactNode {
  const invocation = useToolInvocation();
  const host = useHostContext();
  const customers = (invocation?.result?.structuredContent as { customers?: Customer[] })
    ?.customers;

  if (!customers) return <Empty>Open this from the customers tool.</Empty>;

  return (
    <Frame title="Customers" subtitle={host?.locale ?? undefined}>
      <ul>
        {customers.map((customer) => (
          <li className={row} key={customer.id}>
            <span>{customer.name}</span>
            <span>{customer.plan}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
