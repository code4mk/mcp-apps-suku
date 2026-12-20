import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SukuProvider } from "../src/SukuProvider.js";
import { useHostStyles } from "../src/hooks/useHostStyles.js";
import { FakeApp, runtimeFor } from "./harness.js";

function Probe(): null {
  useHostStyles();
  return null;
}

function mount(context: Record<string, unknown>) {
  const app = new FakeApp({ hostContext: context });
  return render(
    <SukuProvider runtime={runtimeFor(app)}>
      <Probe />
    </SukuProvider>,
  );
}

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.cssText = "";
});

describe("useHostStyles", () => {
  /**
   * The attribute CSS and Tailwind's `dark:` variant select on. Without
   * it a UI follows the operating system, which can disagree with the
   * host the user is actually looking at.
   */
  it("sets the theme the host reports", async () => {
    mount({ theme: "dark" });

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });
  });

  it("falls back to light when the host says nothing", async () => {
    mount({});

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    });
  });

  /** So the browser themes scrollbars, and `light-dark()` resolves. */
  it("sets color-scheme to match", async () => {
    mount({ theme: "dark" });

    await waitFor(() => {
      expect(document.documentElement.style.colorScheme).toBe("dark");
    });
  });

  /**
   * The point of the whole hook: the host's own palette reaches the CSS.
   * These are the names the MCP Apps spec defines — an earlier version
   * of this stylesheet invented its own, so every variable silently
   * fell through to a hardcoded fallback and no host colour was ever
   * used. Nothing failed; it just never worked.
   */
  it("applies the host's style variables", async () => {
    mount({
      theme: "light",
      styles: {
        variables: {
          "--color-background-primary": "rgb(1, 2, 3)",
          "--color-text-primary": "rgb(4, 5, 6)",
        },
      },
    });

    await waitFor(() => {
      const style = document.documentElement.style;
      expect(style.getPropertyValue("--color-background-primary")).toBe("rgb(1, 2, 3)");
      expect(style.getPropertyValue("--color-text-primary")).toBe("rgb(4, 5, 6)");
    });
  });

  /** A host that sent a plain property would otherwise restyle the page. */
  it("ignores anything that is not a custom property", async () => {
    mount({ styles: { variables: { background: "red" } } });

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    });
    expect(document.documentElement.style.background).toBe("");
  });

  it("ignores an undefined value rather than writing it", async () => {
    mount({ styles: { variables: { "--color-text-primary": undefined } } });

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    });
    expect(document.documentElement.style.getPropertyValue("--color-text-primary")).toBe("");
  });

  it("survives a host that sends no styles at all", async () => {
    expect(() => mount({ theme: "dark", styles: undefined })).not.toThrow();
  });

  /**
   * Two entries can share a document in development. One unmounting
   * must not strip the other's colours, or leave its own behind.
   */
  it("reverts everything on unmount", async () => {
    const view = mount({
      theme: "dark",
      styles: { variables: { "--color-text-primary": "rgb(7, 8, 9)" } },
    });

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });

    view.unmount();

    expect(document.documentElement.getAttribute("data-theme")).toBeNull();
    expect(document.documentElement.style.getPropertyValue("--color-text-primary")).toBe("");
  });

  it("writes to a target when given one", async () => {
    const target = document.createElement("div");
    document.body.append(target);

    const app = new FakeApp({ hostContext: { theme: "dark" } });
    render(
      <SukuProvider runtime={runtimeFor(app)}>
        <Scoped target={target} />
      </SukuProvider>,
    );

    await waitFor(() => {
      expect(target.getAttribute("data-theme")).toBe("dark");
    });
    expect(document.documentElement.getAttribute("data-theme")).toBeNull();

    target.remove();
  });
});

function Scoped({ target }: { target: HTMLElement }): null {
  useHostStyles({ target });
  return null;
}
