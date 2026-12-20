import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Project } from "@/data.js";
import { Avatar, Empty, Frame, List, Pill, Progress, row } from "@/components";

const TONE = {
  active: "good",
  paused: "warn",
  done: "neutral",
} as const;

/**
 * Renders the result the invoking tool already produced.
 *
 * No call is made on mount: the host delivered the result that opened
 * this UI, and asking the server again for data it just sent is a
 * wasted round trip and a visible flash of empty state.
 */
export function Projects(): ReactNode {
  const invocation = useToolInvocation();
  const projects = (invocation?.result?.structuredContent as { projects?: Project[] })?.projects;

  if (!projects) return <Empty>Open this from the projects tool.</Empty>;
  if (projects.length === 0) return <Empty>No projects match.</Empty>;

  const open = projects.reduce((sum, project) => sum + project.openTickets, 0);

  return (
    <Frame
      title="Projects"
      subtitle={`${projects.length} shown · ${open} open tickets`}
      meta={`${projects.filter((p) => p.status === "active").length} active`}
    >
      <List>
        {projects.map((project) => (
          <li className={row} key={project.id}>
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar name={project.owner} />
              <div className="min-w-0">
                <div className="truncate font-medium">{project.name}</div>
                <div className="text-faint text-[11px]">
                  {project.owner} · updated {project.updated}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Progress value={project.progress} />
              <span className="text-muted hidden font-mono text-[11px] tabular-nums sm:inline">
                {project.openTickets} open
              </span>
              <Pill tone={TONE[project.status]}>{project.status}</Pill>
            </div>
          </li>
        ))}
      </List>
    </Frame>
  );
}
