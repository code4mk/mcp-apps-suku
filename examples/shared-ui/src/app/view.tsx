import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import type { Project } from "../types.js";

import "./app.css";

/**
 * One UI, three tools.
 *
 * This component is the acceptance test for `useToolInvocation()`
 * (§10.4): three tools point at this single resource, so the only way
 * to know what to render is to ask which tool opened it. Without that
 * hook this example cannot be written at all.
 *
 * `invocation.toolName` is the tool's identity, which the host supplies
 * in the invocation context — not something the UI can infer from the
 * result's shape, because two of these three results contain a project.
 */
export function ProjectAdminView(): ReactNode {
  const invocation = useToolInvocation();

  if (!invocation) {
    return <Shell title="Project admin">Waiting for a tool call…</Shell>;
  }

  switch (invocation.toolName) {
    case "get_project":
      return <Details invocation={invocation} />;
    case "update_project":
      return <Updated invocation={invocation} />;
    case "delete_project":
      return <Deleted invocation={invocation} />;
    default:
      // A tool was added on the server and pointed at this resource
      // without a branch here. Say so rather than render nothing.
      return (
        <Shell title="Project admin">
          <p className="failed" role="alert">
            This UI does not know how to render “{invocation.toolName}”.
          </p>
        </Shell>
      );
  }
}

type Invocation = NonNullable<ReturnType<typeof useToolInvocation>>;

function structured<T>(invocation: Invocation): T | undefined {
  return invocation.result?.structuredContent as T | undefined;
}

function Details({ invocation }: { invocation: Invocation }): ReactNode {
  const data = structured<{ project: Project }>(invocation);
  if (!data) return <Shell title="Project">Loading…</Shell>;

  return (
    <Shell title={data.project.name} badge="Viewing">
      <dl>
        <dt>Status</dt>
        <dd>{data.project.status}</dd>
        <dt>Owner</dt>
        <dd>{data.project.owner}</dd>
        <dt>Id</dt>
        <dd>{data.project.id}</dd>
      </dl>
    </Shell>
  );
}

function Updated({ invocation }: { invocation: Invocation }): ReactNode {
  const data = structured<{ project: Project; changed: string[] }>(invocation);
  if (!data) return <Shell title="Project">Saving…</Shell>;

  return (
    <Shell title={data.project.name} badge="Updated">
      <p className="changed">
        {data.changed.length === 0
          ? "Nothing changed."
          : `Changed ${data.changed.join(", ")}.`}
      </p>
      <dl>
        <dt>Status</dt>
        <dd>{data.project.status}</dd>
        <dt>Owner</dt>
        <dd>{data.project.owner}</dd>
      </dl>
    </Shell>
  );
}

function Deleted({ invocation }: { invocation: Invocation }): ReactNode {
  const data = structured<{ deleted: true; projectId: string }>(invocation);
  if (!data) return <Shell title="Project">Deleting…</Shell>;

  return (
    <Shell title="Deleted" badge="Deleted">
      <p className="deleted">
        Project <code>{data.projectId}</code> was deleted.
      </p>
    </Shell>
  );
}

function Shell({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <main className="frame">
      <header>
        <h1>{title}</h1>
        {badge ? <span className={`badge ${badge.toLowerCase()}`}>{badge}</span> : null}
      </header>
      {children}
    </main>
  );
}
