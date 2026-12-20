import type { Message } from "@/types.js";

/**
 * Invented data.
 *
 * **Fixtures are committed source.** Everything here is made up on
 * purpose: no real names, addresses, or message contents. See
 * `docs/security-review.md`.
 *
 * Sixteen messages rather than five, with labels on some and not
 * others, long subjects beside short ones, and a thread count that
 * sometimes exceeds one. A list that only ever sees tidy rows is a list
 * whose truncation nobody has looked at.
 */
export const MESSAGES: Message[] = [
  { id: "m-1", from: "Release Bot", subject: "Build 412 is green", preview: "All checks passed on main. Artifacts published to the staging channel.", unread: true, receivedAt: "09:14", starred: false, hasAttachment: false, labels: ["ci"] },
  { id: "m-2", from: "Wren Castellan", subject: "Re: quarterly roadmap", preview: "Agreed on the sequencing, one note on staffing before we commit to the dates.", unread: true, receivedAt: "08:02", starred: true, hasAttachment: true, labels: ["planning"] },
  { id: "m-3", from: "Design Review", subject: "Notes from Tuesday", preview: "Three small changes before we ship the empty state.", unread: true, receivedAt: "07:41", starred: false, hasAttachment: false, labels: ["design", "review"] },
  { id: "m-4", from: "Ira Lindqvist", subject: "Lunch Thursday?", preview: "There is a new place near the office.", unread: false, receivedAt: "Yesterday", starred: false, hasAttachment: false, labels: [] },
  { id: "m-5", from: "Billing", subject: "Your receipt", preview: "Thanks — nothing is due.", unread: false, receivedAt: "Yesterday", starred: false, hasAttachment: true, labels: ["finance"] },
  { id: "m-6", from: "Ren Okafor", subject: "Ingest backlog — can you take a look before standup?", preview: "Queue depth has been climbing since the deploy last night.", unread: true, receivedAt: "Yesterday", starred: true, hasAttachment: false, labels: ["urgent"] },
  { id: "m-7", from: "Security Digest", subject: "Weekly summary", preview: "No new advisories affecting your dependencies.", unread: false, receivedAt: "Mon", starred: false, hasAttachment: false, labels: ["security"] },
  { id: "m-8", from: "Kai Lindgren", subject: "Invoice numbering", preview: "The sequence resets per tenant, which I do not think we intended.", unread: false, receivedAt: "Mon", starred: false, hasAttachment: true, labels: ["finance", "bug"] },
  { id: "m-9", from: "Noor Abadi", subject: "Draft: incident write-up", preview: "First pass attached. The timeline section still needs your half.", unread: false, receivedAt: "Mon", starred: false, hasAttachment: true, labels: ["writing"] },
  { id: "m-10", from: "Calendar", subject: "Tomorrow: 3 meetings", preview: "Roadmap review, 1:1 with Sol, design critique.", unread: false, receivedAt: "Sun", starred: false, hasAttachment: false, labels: [] },
  { id: "m-11", from: "Sol Marchetti", subject: "Re: Re: Re: export format", preview: "Last one from me — CSV is fine if we quote the newlines.", unread: false, receivedAt: "Sun", starred: false, hasAttachment: false, labels: ["bug"] },
  { id: "m-12", from: "Tam Ekwueme", subject: "Edge config rollback", preview: "Rolled back to the previous rule set. Latency is back to normal.", unread: false, receivedAt: "Sat", starred: false, hasAttachment: false, labels: ["ops"] },
  { id: "m-13", from: "Mira Vanterpool", subject: "Welcome aboard", preview: "Your accounts are set up. Here is where everything lives.", unread: false, receivedAt: "Sat", starred: true, hasAttachment: true, labels: ["people"] },
  { id: "m-14", from: "Status Page", subject: "Resolved: elevated error rates", preview: "The incident has been resolved. A post-mortem will follow.", unread: false, receivedAt: "Fri", starred: false, hasAttachment: false, labels: ["ops"] },
  { id: "m-15", from: "Juno Bergstrom", subject: "Contract renewal — Northwind", preview: "They want a two-year term at the current rate.", unread: false, receivedAt: "Fri", starred: false, hasAttachment: true, labels: ["sales"] },
  { id: "m-16", from: "Docs Bot", subject: "3 pages need review", preview: "Pages untouched for 90 days are flagged automatically.", unread: false, receivedAt: "Thu", starred: false, hasAttachment: false, labels: ["docs"] },
];

export function unreadCount(messages: readonly Message[]): number {
  return messages.filter((message) => message.unread).length;
}

export function matching(query: string): Message[] {
  const needle = query.toLowerCase();
  return MESSAGES.filter(
    (message) =>
      message.subject.toLowerCase().includes(needle) ||
      message.from.toLowerCase().includes(needle) ||
      message.preview.toLowerCase().includes(needle) ||
      message.labels.some((label) => label.includes(needle)),
  );
}
