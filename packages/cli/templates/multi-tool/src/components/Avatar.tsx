import type { ReactNode } from "react";

/** Initials, as a stand-in for an avatar nobody has uploaded. */
export function Avatar({ name }: { name: string }): ReactNode {
  /*
   * Only word-like parts count. Splitting on whitespace and taking the
   * first two gives "Pike & Rowe" the initials "P&", which looks like a
   * rendering bug because it is one.
   */
  const initials = name
    .split(/\s+/)
    .filter((part) => /^[\p{L}\p{N}]/u.test(part))
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <span
      className="bg-sunken text-muted inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
