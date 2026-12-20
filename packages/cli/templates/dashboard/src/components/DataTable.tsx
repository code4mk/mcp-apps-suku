import type { ReactNode } from "react";

import { Empty } from "./States.jsx";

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
  maxHeight,
}: {
  caption: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  empty: ReactNode;
  maxHeight?: number;
}): ReactNode {
  if (rows.length === 0) return <Empty>{empty}</Empty>;

  return (
    <div
      className="border-line overflow-auto rounded-lg border"
      style={maxHeight ? { maxHeight } : undefined}
    >
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-raised sticky top-0 z-10">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={column.align === "end" ? "text-right" : "text-left"}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-raised/70">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={column.align === "end" ? "text-right" : "text-left"}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
