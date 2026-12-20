import type { Message } from "../types.js";

/**
 * Invented data.
 *
 * **Fixtures are committed source.** Everything here is made up on
 * purpose: no real names, addresses, or message contents. See
 * `docs/security-review.md`.
 */
export const MESSAGES: Message[] = [
  {
    id: "m-1",
    from: "Release Bot",
    subject: "Build 412 is green",
    preview: "All checks passed on main.",
    unread: true,
    receivedAt: "09:14",
  },
  {
    id: "m-2",
    from: "Wren Castellan",
    subject: "Re: quarterly roadmap",
    preview: "Agreed on the sequencing, one note on staffing.",
    unread: true,
    receivedAt: "08:02",
  },
  {
    id: "m-3",
    from: "Design Review",
    subject: "Notes from Tuesday",
    preview: "Three small changes before we ship the empty state.",
    unread: false,
    receivedAt: "Yesterday",
  },
  {
    id: "m-4",
    from: "Ira Lindqvist",
    subject: "Lunch Thursday?",
    preview: "There is a new place near the office.",
    unread: false,
    receivedAt: "Yesterday",
  },
  {
    id: "m-5",
    from: "Billing",
    subject: "Your receipt",
    preview: "Thanks — nothing is due.",
    unread: false,
    receivedAt: "Mon",
  },
];

export function unreadCount(messages: readonly Message[]): number {
  return messages.filter((message) => message.unread).length;
}

export function matching(query: string): Message[] {
  const needle = query.toLowerCase();
  return MESSAGES.filter(
    (message) =>
      message.subject.toLowerCase().includes(needle) ||
      message.from.toLowerCase().includes(needle),
  );
}
