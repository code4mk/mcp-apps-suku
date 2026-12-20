import { useHostCapabilities, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Frame, Loading, Pill, Section } from "@/components";
import type { Settings } from "@/types.js";

/**
 * Degrades on a missing capability.
 *
 * Never assume a capability exists: hosts differ, and the inspector's
 * capability editor is there so this branch can be seen without one.
 */
export function SettingsView(): ReactNode {
  const invocation = useToolInvocation();
  const capabilities = useHostCapabilities();
  const settings = invocation?.result?.structuredContent as Settings | undefined;

  if (!settings) {
    return (
      <Frame title="Settings" subtitle="Loading">
        <Loading rows={3} />
      </Frame>
    );
  }

  const canSave = capabilities?.viewState !== undefined;

  return (
    <Frame
      title="Settings"
      subtitle={settings.address}
      meta={canSave ? undefined : <Pill tone="warn">read-only host</Pill>}
    >
      <Section title="Signature" description="Appended to every message you send">
        <div className="border-line bg-raised rounded-lg border p-3">
          <label htmlFor="signature" className="sr-only">
            Signature
          </label>
          <textarea id="signature" defaultValue={settings.signature} />
        </div>
      </Section>

      <Section title="Digest" description="How often we summarise what you missed">
        <div className="border-line bg-raised rounded-lg border p-3">
          <label htmlFor="digest" className="sr-only">
            Digest
          </label>
          <select id="digest" defaultValue={settings.digest}>
            <option value="off">Off</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>
      </Section>

      <div className="border-line mt-5 flex items-center justify-between gap-3 border-t pt-3">
        <p className="text-faint m-0 text-[11px]">
          {canSave
            ? "Changes are kept in this host's view state."
            : "This host does not offer view state, so nothing here can be saved."}
        </p>
        <button className="bg-accent shrink-0 text-white" disabled={!canSave}>
          Save
        </button>
      </div>
    </Frame>
  );
}
