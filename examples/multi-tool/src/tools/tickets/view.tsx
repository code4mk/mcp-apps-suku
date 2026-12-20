import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { projectName, type Ticket } from "@/data.js";
import { Empty, Frame, List, Pill, row } from "@/components";

const TONE = {
  high: "bad",
  normal: "info",
  low: "neutral",
} as const;

export function Tickets(): ReactNode {
  const invocation = useToolInvocation();
  const tickets = (invocation?.result?.structuredContent as { tickets?: Ticket[] })?.tickets;

  if (!tickets) return <Empty>Open this from the tickets tool.</Empty>;
  if (tickets.length === 0) return <Empty>No tickets.</Empty>;

  const high = tickets.filter((ticket) => ticket.priority === "high").length;

  return (
    <Frame
      title="Tickets"
      subtitle={`${tickets.length} open · ${high} high priority`}
      meta={projectName(tickets[0]?.projectId ?? "")}
    >
      <List>
        {tickets.map((ticket) => (
          <li className={row} key={ticket.id}>
            <div className="min-w-0">
              <div className="truncate font-medium">{ticket.title}</div>
              <div className="text-faint mt-0.5 flex items-center gap-1.5 text-[11px]">
                <span className="font-mono">{ticket.id}</span>
                <span aria-hidden="true">·</span>
                <span>{ticket.assignee}</span>
                <span aria-hidden="true">·</span>
                <span>{ticket.age} old</span>
                {ticket.comments > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {ticket.comments} comment{ticket.comments === 1 ? "" : "s"}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
            <Pill tone={TONE[ticket.priority]}>{ticket.priority}</Pill>
          </li>
        ))}
      </List>
    </Frame>
  );
}
