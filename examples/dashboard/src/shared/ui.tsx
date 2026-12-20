import { useHostStyles } from "@code4mk-dev/mcp-suku-react";
import { useMemo, useState, type ReactNode } from "react";

import "./ui.css";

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
  useHostStyles();

  return (
    <main className="p-4">
      <header className="mb-3.5 flex items-start justify-between gap-4">
        <div>
          <h1 className="m-0 text-base">{title}</h1>
          {subtitle ? <p className="text-muted mt-0.5 mb-0 text-[13px]">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

/**
 * Colour for a change: up is good, down is not, flat is neither.
 *
 * A lookup rather than an interpolated class name. Tailwind scans source
 * text for complete class names, so a name assembled at runtime —
 * `delta-${direction}` — is one it never sees and never generates.
 */
function deltaTone(delta: number): string {
  if (delta > 0) return "text-up";
  if (delta < 0) return "text-down";
  return "text-muted";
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

  return (
    <article className="bg-card border-line rounded-md border px-3 py-2.5">
      <h2 className="text-muted m-0 text-xs font-medium">{label}</h2>
      <p className="mt-1 mb-0.5 text-xl">{formatted}</p>
      <p className={`m-0 text-xs ${deltaTone(delta)}`}>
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
            <th key={column.key} scope="col" className={column.align === "end" ? "text-right" : "text-left"}>
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column) => (
              <td key={column.key} className={column.align === "end" ? "text-right" : "text-left"}>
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
    <div className="mb-2.5">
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
    <fieldset className="m-0 mb-3 flex flex-wrap items-center gap-3 border-0 p-0">
      <legend className="text-muted mb-[3px] block text-xs">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="mt-0 inline-flex items-center gap-1 text-[13px]">
          <input
            className="w-auto"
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

/**
 * A severity pill.
 *
 * The tone is looked up, not interpolated into the class name: Tailwind
 * generates a class only if it finds the complete name in the source,
 * so `badge-${severity}` would compile to nothing.
 */
export function Badge({ severity }: { severity: "high" | "medium" | "low" }): ReactNode {
  const tone = {
    high: "text-down border-down/40",
    medium: "text-[#b07d2b] border-[#b07d2b55]",
    low: "text-muted border-line",
  }[severity];

  return (
    <span className={`rounded-full border px-1.5 py-px text-[11px] ${tone}`}>{severity}</span>
  );
}

export function Empty({ children }: { children: ReactNode }): ReactNode {
  return <p className="text-muted">{children}</p>;
}

export function Loading({ what }: { what: string }): ReactNode {
  return (
    <p className="text-muted" role="status">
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
    <div className="text-down" role="alert">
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
