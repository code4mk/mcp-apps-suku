import { useState } from "react";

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
