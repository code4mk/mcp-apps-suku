import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Greeting } from "../../types.js";

import "./greeting.css";

/**
 * The whole UI.
 *
 * Data comes from the invocation — the tool call that opened this view —
 * not from a call this component makes. That is the normal case: the
 * host has already run the tool by the time the UI is rendered, so
 * calling it again on mount would be a second, redundant round trip.
 */
export function GreetingView(): ReactNode {
  const invocation = useToolInvocation();
  const greeting = invocation?.result?.structuredContent as Greeting | undefined;

  if (!greeting) {
    // Reached before the host has delivered the result, and in a host
    // that renders the UI without one.
    return <p className="pending">Waiting for a greeting…</p>;
  }

  return (
    <main className="card">
      <p className="message">{greeting.message}</p>
      <dl>
        <dt>Language</dt>
        <dd>{greeting.language}</dd>
        <dt>Register</dt>
        <dd>{greeting.formal ? "formal" : "casual"}</dd>
      </dl>
    </main>
  );
}
