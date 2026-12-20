import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Empty, Frame, Loading, meta, preview, row } from "../../shared/App.jsx";
import type { Message } from "../../types.js";

export function InboxView(): ReactNode {
  const invocation = useToolInvocation();
  const data = invocation?.result?.structuredContent as
    | { messages: Message[]; unread: number }
    | undefined;

  if (!data) return <Loading />;

  return (
    <Frame
      title="Inbox"
      subtitle={`${data.messages.length} messages · ${data.unread} unread`}
    >
      {data.messages.length === 0 ? (
        <Empty>Nothing here.</Empty>
      ) : (
        <ul>
          {data.messages.map((message) => (
            <li key={message.id} className={message.unread ? `${row} font-semibold` : row}>
              <span>
                {message.from}
                <span className={preview}> — {message.subject}</span>
              </span>
              <span className={meta}>{message.receivedAt}</span>
            </li>
          ))}
        </ul>
      )}
    </Frame>
  );
}
