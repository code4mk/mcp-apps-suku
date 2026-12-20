import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import { useState, type ReactNode } from "react";

import { Frame, Loading, Section } from "@/components";
import type { Draft } from "@/types.js";

/**
 * A form seeded from the invocation.
 *
 * The draft arrives with the tool call; the UI owns it from there. This
 * is the shape most "create" tools take.
 */
export function ComposeView(): ReactNode {
  const invocation = useToolInvocation();
  const seed = (invocation?.result?.structuredContent as { draft: Draft } | undefined)?.draft;

  const [body, setBody] = useState<string | null>(null);

  if (!seed) {
    return (
      <Frame title="Compose" subtitle="Loading">
        <Loading rows={3} />
      </Frame>
    );
  }

  const text = body ?? seed.body;

  return (
    <Frame title="Compose" subtitle={`To ${seed.to}`} meta={`${text.length} characters`}>
      <div className="border-line bg-raised rounded-lg border">
        <div className="border-line flex items-center gap-2 border-b px-3 py-2">
          <span className="text-faint w-14 shrink-0 text-[11px]">To</span>
          <span className="truncate text-[13px]">{seed.to}</span>
        </div>
        <div className="border-line flex items-center gap-2 border-b px-3 py-2">
          <label htmlFor="subject" className="text-faint m-0 w-14 shrink-0 text-[11px]">
            Subject
          </label>
          <input
            id="subject"
            defaultValue={seed.subject}
            className="border-0 bg-transparent px-0 py-0"
          />
        </div>
        <div className="px-3 py-2">
          <label htmlFor="body" className="sr-only">
            Message
          </label>
          <textarea
            id="body"
            value={text}
            onChange={(event) => setBody(event.target.value)}
            className="min-h-40 border-0 bg-transparent px-0 py-0"
          />
        </div>
      </div>

      <Section title="Sending">
        {/* No send: this project has no server. The point is the UI. */}
        <div className="flex items-center justify-between gap-3">
          <p className="text-faint m-0 text-[11px]">
            This example has no server, so there is nowhere to send it.
          </p>
          <button className="bg-accent shrink-0 text-white" disabled>
            Send
          </button>
        </div>
      </Section>
    </Frame>
  );
}
