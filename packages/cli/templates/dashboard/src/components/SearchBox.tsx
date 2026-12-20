import type { ReactNode } from "react";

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
    <div className="min-w-44 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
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
