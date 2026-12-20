import { useMcpTool, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Analytics } from "../../data.js";
import { Failed, Frame, Loading, row } from "../../shared/App.jsx";

/**
 * Initial data from the invocation, refreshed on demand.
 *
 * `useMcpTool` is for follow-up calls like this one, never for the
 * first load.
 */
export function AnalyticsView(): ReactNode {
  const invocation = useToolInvocation();
  const { call, data, loading, error } = useMcpTool("get_analytics");

  const initial = invocation?.result?.structuredContent as Analytics | undefined;
  const refreshed = data?.structuredContent as Analytics | undefined;
  const shown = refreshed ?? initial;

  return (
    <Frame title="Analytics">
      {error ? <Failed error={error} /> : null}
      {shown ? (
        <ul>
          <li className={row}>
            <span>Projects</span>
            <span>{shown.totalProjects}</span>
          </li>
          <li className={row}>
            <span>Active</span>
            <span>{shown.activeProjects}</span>
          </li>
          <li className={row}>
            <span>Open tickets</span>
            <span>{shown.openTickets}</span>
          </li>
        </ul>
      ) : null}
      {loading ? <Loading /> : null}
      <button onClick={() => void call({}).catch(() => undefined)} disabled={loading}>
        Refresh
      </button>
    </Frame>
  );
}
