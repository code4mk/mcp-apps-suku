import { useHostContext } from "@code4mk-dev/mcp-suku-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import "./ui.css";

/** Follow the host's theme, on the document element so the page follows. */
export function useHostTheme(): void {
  const theme = useHostContext()?.theme ?? "light";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    return () => document.documentElement.removeAttribute("data-theme");
  }, [theme]);
}

export function Frame({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  actions?: ReactNode;
  children: ReactNode;
}): ReactNode {
  useHostTheme();

  return (
    <main className="frame">
      <header>
        <div>
          <h1>{title}</h1>
          {subtitle ? <p className="subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="actions">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

/** A metric card. The unit decides the formatting, not the call site. */
export function MetricCard({
  label,
  value,
  unit,
  delta,
}: {
  label: string;
  value: number;
  unit: "count" | "currency" | "percent";
  delta: number;
}): ReactNode {
  const formatted = useMemo(() => formatValue(value, unit), [value, unit]);
  const direction = delta === 0 ? "flat" : delta > 0 ? "up" : "down";

  return (
    <article className="metric">
      <h2>{label}</h2>
      <p className="value">{formatted}</p>
      <p className={`delta ${direction}`}>
        {delta > 0 ? "+" : ""}
        {delta.toFixed(1)}%
      </p>
    </article>
  );
}

export function formatValue(
  value: number,
  unit: "count" | "currency" | "percent",
): string {
  switch (unit) {
    case "currency":
      return new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: 0,
      }).format(value);
    case "percent":
      return `${value.toFixed(1)}%`;
    default:
      return new Intl.NumberFormat("en-GB").format(value);
  }
}

export interface Column<Row> {
  readonly key: string;
  readonly header: string;
  readonly render: (row: Row) => ReactNode;
  readonly align?: "start" | "end";
}

/** A table with a caption, because a table without one is unreadable aloud. */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
}: {
  caption: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  empty: ReactNode;
}): ReactNode {
  if (rows.length === 0) return <Empty>{empty}</Empty>;

  return (
    <table>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.key} scope="col" className={column.align ?? "start"}>
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column) => (
              <td key={column.key} className={column.align ?? "start"}>
                {column.render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A labelled search box. Controlled, so a scenario can start it full. */
export function SearchBox({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}): ReactNode {
  const id = `search-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div className="search">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder ?? ""}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** A filter group as real radio buttons, so it is keyboard-navigable. */
export function FilterGroup<Value extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (next: Value) => void;
}): ReactNode {
  return (
    <fieldset className="filters">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={legend}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return <p className="empty">{children}</p>;
}

export function Loading({ what }: { what: string }): ReactNode {
  return (
    <p className="loading" role="status">
      Loading {what}…
    </p>
  );
}

export function Failed({
  error,
  onRetry,
}: {
  error: Error;
  onRetry?: (() => void) | undefined;
}): ReactNode {
  return (
    <div className="failed" role="alert">
      <p>{error.message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

/** Shared state helper: a search box plus a filter, applied together. */
export function useFilters<Value extends string>(initial: Value): {
  query: string;
  setQuery: (next: string) => void;
  filter: Value;
  setFilter: (next: Value) => void;
} {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Value>(initial);
  return { query, setQuery, filter, setFilter };
}
