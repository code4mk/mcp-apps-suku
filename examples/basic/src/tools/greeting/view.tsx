import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Badge, Card, Empty, Field, Shell } from "@/components";
import type { Greeting } from "@/types.js";

/**
 * The whole UI.
 *
 * Data comes from the invocation — the tool call that opened this view —
 * not from a call this component makes. That is the normal case: the
 * host has already run the tool by the time the UI is rendered, so
 * calling it again on mount would be a second, redundant round trip.
 *
 * This example stays deliberately small. It is the one people read
 * first, so it shows the shape of an app and nothing else: one tool,
 * one result, one screen. The pieces it renders live in `components/`,
 * one file each, because that is where they go once there are more of
 * them — the dashboard example is the same idea with fifteen.
 */
export function GreetingView(): ReactNode {
  const invocation = useToolInvocation();
  const greeting = invocation?.result?.structuredContent as Greeting | undefined;

  if (!greeting) {
    // Reached before the host has delivered the result, and in a host
    // that renders the UI without one.
    return (
      <Shell>
        <Empty>Waiting for a greeting…</Empty>
      </Shell>
    );
  }

  return (
    <Shell>
      <Card>
        <p className="m-0 text-[22px] leading-snug font-semibold tracking-tight">
          {greeting.message}
        </p>

        <dl className="border-line mt-4 grid grid-cols-2 gap-3 border-t pt-4">
          <Field label="Language">{greeting.language}</Field>
          <Field label="Register">
            <Badge>{greeting.formal ? "formal" : "casual"}</Badge>
          </Field>
        </dl>
      </Card>
    </Shell>
  );
}
