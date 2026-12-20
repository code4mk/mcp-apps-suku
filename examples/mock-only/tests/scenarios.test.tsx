import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import mocks from "../src/mocks/index.js";
import { ComposeView } from "../src/tools/compose/view.jsx";
import { InboxView } from "../src/tools/inbox/view.jsx";
import { SearchView } from "../src/tools/search/view.jsx";
import { SettingsView } from "../src/tools/settings/view.jsx";

/**
 * Every scenario, rendered.
 *
 * A scenario nobody renders is a scenario that has drifted from the UI.
 * These are the same fixtures `suku dev` serves, so a failure here is a
 * failure a developer would have hit in the browser.
 */
function show(
  ui: ReactNode,
  options: { scenario?: string; invocation?: unknown } = {},
): void {
  render(
    <MockSukuProvider
      mocks={mocks}
      latency={0}
      {...(options.scenario ? { scenario: options.scenario } : {})}
      {...("invocation" in options
        ? { invocation: options.invocation as never }
        : {})}
    >
      {ui}
    </MockSukuProvider>,
  );
}

describe("inbox", () => {
  it("renders the messages and the unread count", async () => {
    show(<InboxView />);
    expect(await screen.findByText(/16 messages · 4 unread/)).toBeTruthy();
    expect(screen.getByText("Release Bot")).toBeTruthy();
  });

  it("shows the empty state in the empty scenario", async () => {
    show(<InboxView />, { scenario: "empty" });
    expect(await screen.findByText("Nothing here.")).toBeTruthy();
  });

  it("renders every row in the large scenario", async () => {
    show(<InboxView />, { scenario: "large" });
    await waitFor(() => {
      expect(screen.getAllByRole("listitem")).toHaveLength(60);
    });
  });

  /** `latency: "never"` — the loading state must stay on screen. */
  it("stays loading in the loading scenario", async () => {
    show(<InboxView />, { scenario: "loading" });
    expect(await screen.findByText("Loading…")).toBeTruthy();
  });
});

describe("search", () => {
  it("renders the invocation's results first", async () => {
    show(<SearchView />, { invocation: { toolName: "search_messages", input: { query: "roadmap" } } });
    expect(await screen.findByText(/“roadmap”/)).toBeTruthy();
    expect(screen.getByText(/quarterly roadmap/)).toBeTruthy();
  });

  it("reports an empty result for a query that matches nothing", async () => {
    show(<SearchView />, {
      invocation: { toolName: "search_messages", input: { query: "zzzznothing" } },
    });
    expect(await screen.findByText(/No messages match/)).toBeTruthy();
  });
});

describe("compose", () => {
  it("seeds the form from the invocation", async () => {
    show(<ComposeView />, {
      invocation: {
        toolName: "draft_message",
        input: { to: "wren@example.invalid", subject: "Re: quarterly roadmap" },
      },
    });

    expect(await screen.findByText(/To wren@example.invalid/)).toBeTruthy();
    expect(screen.getByLabelText("Subject")).toHaveProperty(
      "value",
      "Re: quarterly roadmap",
    );
  });
});

describe("settings", () => {
  it("enables saving when the host supports view state", async () => {
    show(<SettingsView />, {
      invocation: { toolName: "get_settings", input: {} },
    });

    const button = await screen.findByRole("button");
    expect(button).toHaveProperty("disabled", false);
  });

  /**
   * The degradation path. Never assume a capability exists: this is the
   * branch the `no-viewstate` scenario exists to make reachable.
   */
  it("degrades when the host has no view state", async () => {
    show(<SettingsView />, {
      scenario: "no-viewstate",
      invocation: { toolName: "get_settings", input: {} },
    });

    const button = await screen.findByRole("button");
    expect(button).toHaveProperty("disabled", true);
    // The button stays a verb; the reason sits beside it.
    expect(await screen.findByText(/does not offer view state/)).toBeTruthy();
  });
});
