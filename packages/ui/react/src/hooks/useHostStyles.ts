import { useEffect } from "react";

import { useHostContext } from "./useHost.js";

/** What the host sends: a map of CSS custom property names to values. */
type StyleVariables = Readonly<Record<string, string | undefined>>;

function variablesOf(styles: unknown): StyleVariables {
  if (typeof styles !== "object" || styles === null) return {};
  const variables = (styles as { variables?: unknown }).variables;
  if (typeof variables !== "object" || variables === null) return {};
  return variables as StyleVariables;
}

export interface UseHostStylesOptions {
  /**
   * Where to put the theme attribute and the variables.
   * Defaults to the document element, which is almost always right:
   * theming only the app's own card leaves the page behind it unthemed,
   * so a dark host shows a white border around a dark UI.
   */
  readonly target?: HTMLElement | null;

  /**
   * The attribute set to "light" or "dark". Defaults to `data-theme`.
   * CSS selects on it, so changing it means changing the stylesheet too.
   */
  readonly attribute?: string;
}

/**
 * Match the host: its theme, and the colours and fonts it offers.
 *
 * Three things happen here, and all three are needed for a UI to look
 * like it belongs in the host rather than like an iframe someone
 * embedded:
 *
 * 1. `data-theme` is set from `hostContext.theme`, which is what CSS
 *    and Tailwind's `dark:` variant select on. Without it a UI follows
 *    `prefers-color-scheme` — the *operating system* — and renders
 *    light inside a host the user deliberately set to dark.
 * 2. `color-scheme` is set to the same value, so the browser themes
 *    scrollbars and form controls, and the CSS `light-dark()` function
 *    resolves the way the host intended.
 * 3. Every variable in `hostContext.styles.variables` is applied as a
 *    custom property — `--color-background-primary`, `--font-sans` and
 *    the rest of the documented set.
 *
 * This reads the host context rather than the SDK's `App`, so it works
 * on both transports. Under the mock a fixture can supply `styles` and
 * `theme`, which means host theming is something you can see and test
 * with no host running — the same property that makes the rest of
 * development possible here.
 *
 * Everything is reverted on unmount, including variables that were
 * already set, so two entries sharing a document cannot leave each
 * other's colours behind.
 */
export function useHostStyles(options: UseHostStylesOptions = {}): void {
  const host = useHostContext();
  const theme = host?.theme === "dark" ? "dark" : "light";
  const variables = variablesOf(host?.styles);

  // The variables object is rebuilt on every context change, so compare
  // by content: an effect keyed on identity would run on every render.
  const signature = JSON.stringify(variables);
  const attribute = options.attribute ?? "data-theme";
  const explicitTarget = options.target;

  useEffect(() => {
    const element = explicitTarget ?? document.documentElement;
    const previousTheme = element.getAttribute(attribute);
    const previousScheme = element.style.colorScheme;

    element.setAttribute(attribute, theme);
    element.style.colorScheme = theme;

    const applied = JSON.parse(signature) as StyleVariables;
    const restore: [string, string][] = [];

    for (const [name, value] of Object.entries(applied)) {
      if (typeof value !== "string" || value === "") continue;
      // Only custom properties. A host that sent "background" would
      // otherwise set a real CSS property on the document element.
      if (!name.startsWith("--")) continue;

      restore.push([name, element.style.getPropertyValue(name)]);
      element.style.setProperty(name, value);
    }

    return () => {
      if (previousTheme === null) element.removeAttribute(attribute);
      else element.setAttribute(attribute, previousTheme);
      element.style.colorScheme = previousScheme;

      for (const [name, value] of restore) {
        if (value === "") element.style.removeProperty(name);
        else element.style.setProperty(name, value);
      }
    };
  }, [theme, signature, attribute, explicitTarget]);
}
