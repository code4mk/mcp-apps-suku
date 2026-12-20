import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Ticket } from "../../data.js";
import { Empty, Frame, row } from "../../shared/App.jsx";

export function Tickets(): ReactNode {
  const invocation = useToolInvocation();
  const tickets = (invocation?.result?.structuredContent as { tickets?: Ticket[] })
    ?.tickets;

  if (!tickets || tickets.length === 0) return <Empty>No tickets.</Empty>;

  return (
    <Frame title="Tickets" subtitle={`${tickets.length} open`}>
      <ul>
        {tickets.map((ticket) => (
          <li className={row} key={ticket.id}>
            <span>{ticket.title}</span>
            <span>{ticket.priority}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
