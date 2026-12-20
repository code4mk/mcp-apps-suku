import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Avatar, Empty, Frame, List, Loading, Pill, meta, preview, row } from "@/components";
import type { Message } from "@/types.js";

/** One row of the mail list. Unread is weight plus a dot, never weight alone. */
function MessageRow({ message }: { message: Message }): ReactNode {
  return (
    <li className={row}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-1.5 flex w-2 shrink-0 justify-center">
          {message.unread ? (
            <span className="bg-accent block h-2 w-2 rounded-full">
              <span className="sr-only">unread</span>
            </span>
          ) : null}
        </span>
        <Avatar name={message.from} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={message.unread ? "truncate font-semibold" : "truncate"}>
              {message.from}
            </span>
            {message.starred ? (
              <span className="text-warn text-[11px]" title="Starred">
                ★<span className="sr-only">starred</span>
              </span>
            ) : null}
            {message.hasAttachment ? (
              /*
               * Drawn, not typed. The obvious characters for this —
               * U+25EB and friends — are missing from enough system
               * fonts to show up as a tofu box, which looks exactly
               * like a rendering bug.
               */
              <svg
                viewBox="0 0 16 16"
                className="text-faint h-3 w-3 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M11 5.5 6.2 10.3a1.7 1.7 0 0 0 2.4 2.4l5.1-5.1a3.2 3.2 0 0 0-4.5-4.5L3.8 8.5a4.7 4.7 0 0 0 6.6 6.6" />
              </svg>
            ) : null}
            {message.hasAttachment ? <span className="sr-only">has attachment</span> : null}
          </div>
          <div className={message.unread ? "truncate font-medium" : "truncate"}>
            {message.subject}
          </div>
          <div className={`truncate ${preview}`}>{message.preview}</div>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={meta}>{message.receivedAt}</span>
        {message.labels.length > 0 ? (
          <span className="flex gap-1">
            {message.labels.map((label) => (
              <Pill key={label}>{label}</Pill>
            ))}
          </span>
        ) : null}
      </div>
    </li>
  );
}

export function InboxView(): ReactNode {
  const invocation = useToolInvocation();
  const data = invocation?.result?.structuredContent as
    | { messages: Message[]; unread: number }
    | undefined;

  if (!data) {
    return (
      <Frame title="Inbox" subtitle="Loading">
        <Loading rows={5} />
      </Frame>
    );
  }

  return (
    <Frame
      title="Inbox"
      subtitle={`${data.messages.length} messages · ${data.unread} unread`}
      meta={data.unread > 0 ? `${data.unread} new` : "All read"}
    >
      {data.messages.length === 0 ? (
        <Empty>Nothing here.</Empty>
      ) : (
        <List>
          {data.messages.map((message) => (
            <MessageRow key={message.id} message={message} />
          ))}
        </List>
      )}
    </Frame>
  );
}
