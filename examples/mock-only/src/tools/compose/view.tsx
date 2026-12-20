import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useState, type ReactNode } from "react";

import { Frame, Loading } from "../../shared/App.jsx";
import type { Draft } from "../../types.js";

/**
 * A form seeded from the invocation.
 *
 * The draft arrives with the tool call; the UI owns it from there. This
 * is the shape most "create" tools take.
 */
export function ComposeView(): ReactNode {
  const invocation = useToolInvocation();
  const seed = (
    invocation?.result?.structuredContent as { draft: Draft } | undefined
  )?.draft;

  const [body, setBody] = useState<string | null>(null);

  if (!seed) return <Loading />;

  return (
    <Frame title="Compose" subtitle={`To ${seed.to}`}>
      <label htmlFor="subject">Subject</label>
      <input id="subject" defaultValue={seed.subject} />

      <label htmlFor="body">Message</label>
      <textarea
        id="body"
        value={body ?? seed.body}
        onChange={(event) => setBody(event.target.value)}
      />

      {/* No send: this project has no server. The point is the UI. */}
      <button disabled>Send (no server in this example)</button>
    </Frame>
  );
}
