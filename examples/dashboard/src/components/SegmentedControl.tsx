import type { ReactNode } from "react";

/**
 * A segmented control, built from real radio inputs.
 *
 * It looks like a row of buttons and behaves like a radio group, which
 * is what it is: arrow keys move between options, the selection is
 * announced, and no JavaScript is needed to make either true.
 */
export function SegmentedControl<Value extends string>({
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
    <fieldset className="border-line bg-sunken m-0 inline-flex items-center gap-0.5 rounded-md border p-0.5">
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <label
            key={option.value}
            className={`m-0 cursor-pointer rounded px-2 py-1 text-[12px] font-medium ${
              active ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <input
              type="radio"
              name={legend}
              className="sr-only"
              checked={active}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        );
      })}
    </fieldset>
  );
}
