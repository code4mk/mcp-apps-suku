import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Project } from "../../data.js";
import { Empty, Frame, row } from "../../shared/App.jsx";

/**
 * Renders the result the invoking tool already produced.
 *
 * No call is made on mount: the host delivered the result that opened
 * this UI, and asking the server again for data it just sent is a
 * wasted round trip and a visible flash of empty state.
 */
export function Projects(): ReactNode {
  const invocation = useToolInvocation();
  const projects = (invocation?.result?.structuredContent as { projects?: Project[] })
    ?.projects;

  if (!projects) return <Empty>Open this from the projects tool.</Empty>;
  if (projects.length === 0) return <Empty>No projects match.</Empty>;

  return (
    <Frame title="Projects" subtitle={`${projects.length} shown`}>
      <ul>
        {projects.map((project) => (
          <li className={row} key={project.id}>
            <span>{project.name}</span>
            <span>
              {project.status} · {project.openTickets} open
            </span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
