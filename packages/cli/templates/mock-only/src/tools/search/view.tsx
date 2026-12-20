import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useState, type ReactNode } from "react";

import {
  Avatar,
  Empty,
  Failed,
  Frame,
  List,
  Loading,
  Pill,
  meta,
  preview,
  row,
} from "@/components";
import type { Message } from "@/types.js";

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
  const refreshed = data?.structuredContent as { messages: Message[]; query: string } | undefined;
  const shown = refreshed ?? initial;

  const submit = (): void => {
    if (query.trim() === "") return;
    void call({ query }).catch(() => undefined);
  };

  return (
    <Frame
      title="Search"
      subtitle={shown ? `${shown.messages.length} results for “${shown.query}”` : "Search messages"}
    >
      {/* A form, so Enter submits without anyone wiring up a key handler. */}
      <form
        className="mb-3 flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex-1">
          <label htmlFor="q" className="sr-only">
            Query
          </label>
          <input
            id="q"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={shown?.query ?? "Search by sender, subject or label…"}
          />
        </div>
        <button type="submit" className="bg-accent text-white" disabled={loading || query.trim() === ""}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error ? <Failed error={error} /> : null}
      {loading && !shown ? <Loading rows={4} /> : null}

      {shown && shown.messages.length === 0 ? (
        <Empty>No messages match “{shown.query}”.</Empty>
      ) : null}

      {shown && shown.messages.length > 0 ? (
        <List>
          {shown.messages.map((message) => (
            <li key={message.id} className={row}>
              <div className="flex min-w-0 items-start gap-2.5">
                <Avatar name={message.from} />
                <div className="min-w-0">
                  <div className="truncate font-medium">{message.from}</div>
                  <div className="truncate">{message.subject}</div>
                  <div className={`truncate ${preview}`}>{message.preview}</div>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className={meta}>{message.receivedAt}</span>
                {message.labels.length > 0 ? <Pill>{message.labels[0]}</Pill> : null}
              </div>
            </li>
          ))}
        </List>
      ) : null}
    </Frame>
  );
}
