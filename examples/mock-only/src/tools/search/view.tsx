import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useState, type ReactNode } from "react";

import { Empty, Failed, Frame, Loading, meta, preview, row } from "../../shared/App.jsx";
import type { Message } from "../../types.js";

/**
 * The one view that calls a tool.
 *
 * Initial results come from the invocation; typing a new query is a
 * follow-up call, which is what `useMcpTool` is for.
 */
export function SearchView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("search_messages");
  const [query, setQuery] = useState("");

  const initial = invocation?.result?.structuredContent as
    | { messages: Message[]; query: string }
    | undefined;
  const refreshed = data?.structuredContent as
    | { messages: Message[]; query: string }
    | undefined;
  const shown = refreshed ?? initial;

  return (
    <Frame title="Search" subtitle={shown ? `“${shown.query}”` : undefined}>
      <label htmlFor="q">Query</label>
      <input
        id="q"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={shown?.query ?? "Search messages"}
      />
      <button
        disabled={loading || query.trim() === ""}
        onClick={() => void call({ query }).catch(() => undefined)}
      >
        {loading ? "Searching…" : "Search"}
      </button>

      {error ? <Failed error={error} /> : null}
      {loading && !shown ? <Loading /> : null}

      {shown && shown.messages.length === 0 ? (
        <Empty>No messages match “{shown.query}”.</Empty>
      ) : null}

      {shown && shown.messages.length > 0 ? (
        <ul>
          {shown.messages.map((message) => (
            <li key={message.id} className={row}>
              <span>
                {message.from}
                <span className={preview}> — {message.subject}</span>
              </span>
              <span className={meta}>{message.receivedAt}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Frame>
  );
}
