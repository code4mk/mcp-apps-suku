import type { McpUiHostContext } from "@code4mk-dev/mcp-suku-core";

import type { MockRuntime } from "./runtime.js";
import type { RecordedCall } from "./types.js";

/**
 * A dev-only panel for driving the mock runtime.
 *
 * Plain DOM, in a shadow root, mounted outside the application root: it
 * sits over the UI being designed, so it must not inherit its styles,
 * appear in its tree, or be findable by a query the application makes.
 *
 * Nothing imports this from a production entry — the virtual runtime
 * module only references it on the mock branch.
 */
export interface InspectorHandle {
  readonly element: HTMLElement;
  destroy(): void;
}

const THEMES = ["light", "dark"] as const;
const DISPLAY_MODES = ["inline", "fullscreen", "pip"] as const;

/** Panels mounted in this document, so a second mount replaces the first. */
const mounted = new WeakMap<Document, InspectorHandle>();

/**
 * Mount the inspector, replacing any panel already in the document.
 *
 * React's Strict Mode runs effects twice in development and the dev
 * runtime is created per mount, so a plain append produced two stacked
 * panels, each watching a different runtime — the second showing calls
 * the UI was not making.
 */
export function mountInspector(runtime: MockRuntime): InspectorHandle {
  mounted.get(document)?.destroy();

  const host = document.createElement("div");
  host.id = "suku-inspector";
  // Outside the app root, so it is not part of the tree under test.
  document.body.appendChild(host);

  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${CSS}</style>`;

  const panel = document.createElement("aside");
  panel.className = "panel";
  // A label rather than a dialog role: a dialog would take focus, and
  // this sits over a UI the developer is interacting with.
  panel.setAttribute("aria-label", "Suku inspector");
  root.appendChild(panel);

  let collapsed = true;
  let calls: RecordedCall[] = [...runtime.calls()];

  const toggle = document.createElement("button");
  toggle.className = "toggle";
  toggle.type = "button";
  panel.appendChild(toggle);

  const body = document.createElement("div");
  body.className = "body";
  panel.appendChild(body);

  function label(): string {
    const scenario = runtime.scenario ? ` · ${runtime.scenario}` : "";
    return `${collapsed ? "▸" : "▾"} suku · mock${scenario}`;
  }

  function render(): void {
    toggle.textContent = label();
    toggle.setAttribute("aria-expanded", String(!collapsed));
    body.hidden = collapsed;
    if (collapsed) return;

    body.replaceChildren(
      section("Transport", transportRow()),
      section("Scenario", scenarioRow()),
      section("Host", hostRows()),
      section("Latency", latencyRow()),
      section("Failure", failureRow()),
      section(`Calls (${calls.length})`, callList()),
    );
  }

  function section(title: string, ...content: Node[]): HTMLElement {
    const element = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = title;
    element.append(heading, ...content);
    return element;
  }

  function transportRow(): HTMLElement {
    const row = document.createElement("p");
    row.className = "status";
    row.textContent = `mock · ${runtime.status}`;
    return row;
  }

  function scenarioRow(): HTMLElement {
    const select = document.createElement("select");
    select.append(option("(default)", ""));
    for (const name of runtime.scenarios) select.append(option(name, name));
    select.value = runtime.scenario ?? "";
    select.addEventListener("change", () => {
      void runtime.setScenario(select.value || undefined).then(render);
    });
    return select;
  }

  function hostRows(): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "grid";
    const context = runtime.getHostContext() ?? {};

    wrapper.append(
      field(
        "Theme",
        choice(THEMES, context.theme, (value) =>
          runtime.emitHostContext({ theme: value } as McpUiHostContext),
        ),
      ),
      field(
        "Display",
        choice(DISPLAY_MODES, context.displayMode as string | undefined, (value) =>
          runtime.emitHostContext({ displayMode: value } as McpUiHostContext),
        ),
      ),
      field("Locale", text(context.locale ?? "", (value) =>
        runtime.emitHostContext({ locale: value } as McpUiHostContext),
      )),
      field(
        "Capabilities",
        text(JSON.stringify(runtime.getCapabilities() ?? {}), (value) => {
          try {
            runtime.setHostCapabilities(JSON.parse(value) as Record<string, never>);
          } catch {
            // Half-typed JSON is the normal state of an editable field;
            // reverting or warning on every keystroke would be noise.
          }
        }),
      ),
    );
    return wrapper;
  }

  function latencyRow(): HTMLElement {
    const wrapper = document.createElement("div");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "3000";
    slider.step = "50";
    slider.value = "0";

    const readout = document.createElement("span");
    readout.className = "readout";
    readout.textContent = "0 ms";

    slider.addEventListener("input", () => {
      const value = Number(slider.value);
      runtime.setLatency(value);
      readout.textContent = `${value} ms`;
    });

    wrapper.append(slider, readout);
    return wrapper;
  }

  function failureRow(): HTMLElement {
    const wrapper = document.createElement("label");
    wrapper.className = "check";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = runtime.failureArmed;
    box.addEventListener("change", () => runtime.failNextCall(box.checked));

    const caption = document.createElement("span");
    caption.textContent = "Fail the next call";
    wrapper.append(box, caption);
    return wrapper;
  }

  function callList(): HTMLElement {
    const list = document.createElement("ol");
    list.className = "calls";

    // Newest first: the call just made is the one being looked at.
    for (const call of [...calls].reverse().slice(0, 20)) {
      const item = document.createElement("li");
      item.className = call.error ? "call failed" : "call";

      const head = document.createElement("div");
      head.className = "call-head";
      head.textContent = `${call.name} · ${call.durationMs}ms`;

      const replay = document.createElement("button");
      replay.type = "button";
      replay.className = "replay";
      replay.textContent = "Replay";
      replay.addEventListener("click", () => {
        void runtime
          .callTool(call.name as never, call.args as never)
          .catch(() => undefined);
      });
      head.appendChild(replay);

      const detail = document.createElement("pre");
      detail.textContent = call.error
        ? call.error
        : JSON.stringify(call.result?.structuredContent ?? call.result?.content ?? null);

      const args = document.createElement("pre");
      args.className = "args";
      args.textContent = JSON.stringify(call.args);

      item.append(head, args, detail);
      list.appendChild(item);
    }

    if (calls.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "No calls yet.";
      return wrap(empty);
    }
    return list;
  }

  toggle.addEventListener("click", () => {
    collapsed = !collapsed;
    render();
  });

  const stopCalls = runtime.onCall((call) => {
    calls = [...calls, call];
    render();
  });
  const stopHost = runtime.subscribe("hostcontextchange", () => render());

  render();

  const handle: InspectorHandle = {
    element: host,
    destroy(): void {
      stopCalls();
      stopHost();
      host.remove();
      if (mounted.get(document) === handle) mounted.delete(document);
    },
  };

  mounted.set(document, handle);
  return handle;
}

function wrap(node: Node): HTMLElement {
  const div = document.createElement("div");
  div.appendChild(node);
  return div;
}

function option(text: string, value: string): HTMLOptionElement {
  const element = document.createElement("option");
  element.textContent = text;
  element.value = value;
  return element;
}

function field(name: string, control: HTMLElement): HTMLElement {
  const wrapper = document.createElement("label");
  wrapper.className = "field";
  const caption = document.createElement("span");
  caption.textContent = name;
  wrapper.append(caption, control);
  return wrapper;
}

function choice(
  values: readonly string[],
  current: string | undefined,
  onPick: (value: string) => void,
): HTMLSelectElement {
  const select = document.createElement("select");
  select.append(option("(unset)", ""));
  for (const value of values) select.append(option(value, value));
  select.value = current ?? "";
  select.addEventListener("change", () => onPick(select.value));
  return select;
}

function text(
  current: string,
  onChange: (value: string) => void,
): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.value = current;
  input.addEventListener("change", () => onChange(input.value));
  return input;
}

const CSS = `
:host { all: initial; }
.panel {
  position: fixed; right: 12px; bottom: 12px; z-index: 2147483647;
  width: 300px; max-height: 70vh; overflow: auto;
  font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #e6e6e6; background: #1b1b1f;
  border: 1px solid #3a3a40; border-radius: 8px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.35);
}
.toggle {
  all: unset; display: block; width: 100%; box-sizing: border-box;
  padding: 8px 10px; cursor: pointer; color: #e6e6e6; font: inherit;
}
.toggle:focus-visible { outline: 2px solid #6ea8fe; outline-offset: -2px; }
.body { padding: 0 10px 10px; }
section { margin-top: 10px; }
h2 {
  margin: 0 0 4px; font-size: 10px; letter-spacing: 0.08em;
  text-transform: uppercase; color: #8a8a93; font-weight: 600;
}
.grid { display: grid; gap: 4px; }
.field { display: grid; grid-template-columns: 76px 1fr; align-items: center; gap: 6px; }
select, input[type="text"] {
  font: inherit; color: #e6e6e6; background: #26262c;
  border: 1px solid #3a3a40; border-radius: 4px; padding: 2px 4px; min-width: 0;
}
input[type="range"] { width: 190px; vertical-align: middle; }
.readout { color: #8a8a93; margin-left: 6px; }
.check { display: flex; align-items: center; gap: 6px; }
.status { margin: 0; color: #7ddc9a; }
.calls { list-style: none; margin: 0; padding: 0; }
.call { border-top: 1px solid #2c2c33; padding: 6px 0; }
.call.failed .call-head { color: #ff8f8f; }
.call-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
.replay {
  all: unset; cursor: pointer; color: #6ea8fe; font: inherit; font-size: 11px;
}
.replay:focus-visible { outline: 1px solid #6ea8fe; }
pre {
  margin: 2px 0 0; white-space: pre-wrap; word-break: break-all;
  color: #b9b9c2; font: inherit; max-height: 80px; overflow: auto;
}
pre.args { color: #8a8a93; }
.muted { color: #8a8a93; margin: 0; }
`;
