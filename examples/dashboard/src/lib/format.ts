import type { Unit } from "@/types.js";

/** The exact value, for a table cell or a tooltip. */
export function formatValue(value: number, unit: Unit): string {
  switch (unit) {
    case "currency": {
      /*
       * Money compacts only above a million, and keeps a decimal when
       * it does. £292,500 fits and is worth showing exactly; £1,738,640
       * does not, and "£2M" would be a different number.
       */
      const compact = value >= 1_000_000;
      return new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: "GBP",
        maximumFractionDigits: compact ? 1 : 0,
        notation: compact ? "compact" : "standard",
      }).format(value);
    }
    case "percent":
      return `${value.toFixed(2)}%`;
    case "ms":
      return `${Math.round(value)} ms`;
    default:
      return new Intl.NumberFormat("en-GB", {
        notation: value >= 100_000 ? "compact" : "standard",
        maximumFractionDigits: 1,
      }).format(value);
  }
}

/** Short form, for axis ticks: one notation for every tick on the scale. */
export function formatAxis(value: number, unit: Unit): string {
  if (unit === "currency") {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
      notation: "compact",
      maximumFractionDigits: 0,
    }).format(value);
  }
  return formatValue(value, unit);
}
