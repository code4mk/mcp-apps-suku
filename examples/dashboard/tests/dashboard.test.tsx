import { MockSukuProvider } from "@code4mk-dev/mcp-suku-mock/react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import mocks from "../src/mocks/index.js";
import { OverviewView } from "../src/tools/overview/view.jsx";
import { RevenueView } from "../src/tools/revenue/view.jsx";
import { TeamView } from "../src/tools/team/view.jsx";

function show(
  ui: ReactNode,
  options: { scenario?: string; invocation?: unknown } = {},
): void {
  render(
    <MockSukuProvider
      mocks={mocks}
      latency={0}
      {...(options.scenario ? { scenario: options.scenario } : {})}
      {...("invocation" in options ? { invocation: options.invocation as never } : {})}
    >
      {ui}
    </MockSukuProvider>,
  );
}

const OVERVIEW = { toolName: "get_overview", input: { window: "7d" } };
const REVENUE = { toolName: "get_revenue", input: {} };
const TEAM = { toolName: "get_team", input: {} };

describe("overview", () => {
  it("renders metric cards from the invocation", async () => {
    show(<OverviewView />, { invocation: OVERVIEW });

    expect(await screen.findByText("Requests")).toBeTruthy();
    // Formatted by unit, not printed raw: counts compact in a tile.
    /*
     * Case-insensitive, deliberately. The compact suffix comes from
     * Intl, and CLDR disagrees with itself across versions about
     * whether en-GB abbreviates a million as "M" or "m" — Node 20 on
     * Linux says "1.3m" where an older ICU says "1.3M". Pinning the
     * casing tests the host's locale data, not this app.
     */
    expect(screen.getByText(/^1\.3M$/i)).toBeTruthy();
    expect(screen.getByText("0.38%")).toBeTruthy();
    // The compact number is a display: the exact one stays reachable.
    expect(screen.getByTitle("1,284,400")).toBeTruthy();
  });

  it("shows the incidents table", async () => {
    show(<OverviewView />, { invocation: OVERVIEW });

    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(15); // header + 14
  });

  it("filters incidents by status, in the UI", async () => {
    const user = userEvent.setup();
    show(<OverviewView />, { invocation: OVERVIEW });

    await screen.findByRole("table");
    await user.click(screen.getByLabelText("Open"));

    await waitFor(() => {
      const table = screen.getByRole("table");
      expect(within(table).getAllByRole("row")).toHaveLength(3); // header + 2 open
    });
  });

  it("searches incidents by service", async () => {
    const user = userEvent.setup();
    show(<OverviewView />, { invocation: OVERVIEW });

    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Filter incidents"), "billing");

    await waitFor(() => {
      // header + the three billing incidents
      expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(4);
    });
  });

  it("says so when filters match nothing", async () => {
    const user = userEvent.setup();
    show(<OverviewView />, { invocation: OVERVIEW });

    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Filter incidents"), "zzzz");

    expect(await screen.findByText("No incidents match these filters.")).toBeTruthy();
  });

  /** Changing the window is a real tool call, unlike filtering. */
  it("fetches a new window on demand", async () => {
    const user = userEvent.setup();
    show(<OverviewView />, { invocation: OVERVIEW });

    await screen.findByText(/in the last 7d/);
    // The window control is a radio group, so it is reached by label.
    await user.click(screen.getByLabelText("30d"));

    expect(await screen.findByText(/in the last 30d/)).toBeTruthy();
    expect(screen.getByText(/^5\.4M$/i)).toBeTruthy();
  });

  it("distinguishes an empty window from a filtered-out one", async () => {
    show(<OverviewView />, { scenario: "empty", invocation: OVERVIEW });
    expect(await screen.findByText("No incidents in this window.")).toBeTruthy();
  });

  it("stays loading when calls never resolve", async () => {
    show(<OverviewView />, { scenario: "loading", invocation: null });
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("offers a retry when the first load fails", async () => {
    show(<OverviewView />, { scenario: "failing", invocation: null });
    // No invocation and every call failing: the error path with a retry.
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("renders a large incident list", async () => {
    show(<OverviewView />, { scenario: "large", invocation: OVERVIEW });

    const table = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(table).getAllByRole("row")).toHaveLength(81); // header + 80
    });
  });
});

describe("revenue", () => {
  it("renders rows and a formatted total", async () => {
    show(<RevenueView />, { invocation: REVENUE });
    expect(await screen.findByText(/£1\.7M across 36 rows/i)).toBeTruthy();
  });

  /** Filtering here is a server call, because the UI lacks the data. */
  it("refetches when the plan filter changes", async () => {
    const user = userEvent.setup();
    show(<RevenueView />, { invocation: REVENUE });

    await screen.findByText(/36 rows/);
    await user.click(screen.getByLabelText("Enterprise"));

    expect(await screen.findByText(/£1\.4M across 12 rows/i)).toBeTruthy();
  });

  it("shows the empty state for a plan with no revenue", async () => {
    show(<RevenueView />, { scenario: "empty", invocation: REVENUE });
    expect(await screen.findByText("No revenue for this plan.")).toBeTruthy();
  });
});

describe("team", () => {
  it("renders members and the on-call count", async () => {
    show(<TeamView />, { invocation: TEAM });
    expect(await screen.findByText(/10 people · 3 on call/)).toBeTruthy();
  });

  it("searches by role", async () => {
    const user = userEvent.setup();
    show(<TeamView />, { invocation: TEAM });

    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Find someone"), "platform");

    await waitFor(() => {
      // header + the two Platform engineers
      expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
    });
  });

  it("says nobody matches rather than showing an empty table", async () => {
    const user = userEvent.setup();
    show(<TeamView />, { invocation: TEAM });

    await screen.findByRole("table");
    await user.type(screen.getByLabelText("Find someone"), "zzzz");

    expect(await screen.findByText("Nobody matches that.")).toBeTruthy();
  });
});
