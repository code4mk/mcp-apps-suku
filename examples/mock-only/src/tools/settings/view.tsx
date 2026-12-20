import { useHostCapabilities, useToolInvocation } from "@code4mk-dev/mcp-suku-react";
import type { ReactNode } from "react";

import { Frame, Loading } from "../../shared/App.jsx";
import type { Settings } from "../../types.js";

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

  if (!settings) return <Loading />;

  const canSave = capabilities?.viewState !== undefined;

  return (
    <Frame title="Settings" subtitle={settings.address}>
      <label htmlFor="signature">Signature</label>
      <textarea id="signature" defaultValue={settings.signature} />

      <label htmlFor="digest">Digest</label>
      <select id="digest" defaultValue={settings.digest}>
        <option value="off">Off</option>
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
      </select>

      <button disabled={!canSave}>
        {canSave ? "Save" : "This host cannot store view state"}
      </button>
    </Frame>
  );
}
