import { useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Empty, Facts, Loading, Shell } from "@/components";
import type { Project } from "@/types.js";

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
    return (
      <Shell title="Project admin">
        <Empty>Waiting for a tool call…</Empty>
      </Shell>
    );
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
          <div
            className="border-critical/40 bg-critical/8 rounded-lg border px-3 py-2.5"
            role="alert"
          >
            <p className="text-critical m-0 text-[12px] font-medium">Unknown tool</p>
            <p className="text-muted mt-1 mb-0 text-[12px]">
              This UI does not know how to render “{invocation.toolName}”.
            </p>
          </div>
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
  if (!data) return <Shell title="Project">{<Loading />}</Shell>;

  return (
    <Shell title={data.project.name} badge="Viewing">
      <Facts
        rows={[
          ["Status", data.project.status],
          ["Owner", data.project.owner],
          ["Id", data.project.id],
        ]}
      />
    </Shell>
  );
}

function Updated({ invocation }: { invocation: Invocation }): ReactNode {
  const data = structured<{ project: Project; changed: string[] }>(invocation);
  if (!data) return <Shell title="Project">{<Loading />}</Shell>;

  return (
    <Shell title={data.project.name} badge="Updated">
      <p className="text-muted mt-0 mb-3 text-[12px]">
        {data.changed.length === 0
          ? "Nothing changed."
          : `Changed ${data.changed.join(", ")}.`}
      </p>
      <Facts
        rows={[
          ["Status", data.project.status],
          ["Owner", data.project.owner],
        ]}
      />
    </Shell>
  );
}

function Deleted({ invocation }: { invocation: Invocation }): ReactNode {
  const data = structured<{ deleted: true; projectId: string }>(invocation);
  if (!data) return <Shell title="Project">{<Loading />}</Shell>;

  return (
    <Shell title="Deleted" badge="Deleted">
      <div className="border-line bg-raised rounded-lg border px-3 py-2.5">
        <p className="text-muted m-0 text-[12px]">
          Project <code className="font-mono text-[12px]">{data.projectId}</code> was deleted.
        </p>
      </div>
    </Shell>
  );
}
