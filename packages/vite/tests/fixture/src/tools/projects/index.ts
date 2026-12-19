import { createRuntime, isMock } from "virtual:suku/runtime";

import { card, SHARED_MARKER } from "../../shared/card.js";
import "../../shared/card.css";

const root = document.getElementById("root");
root?.appendChild(card("projects"));
root?.setAttribute("data-entry", "projects");
root?.setAttribute("data-shared", SHARED_MARKER);
root?.setAttribute("data-mock", String(isMock));

export const runtime = createRuntime();

// A guard on the define must be eliminated entirely in a production
// build: the literal makes the whole branch unreachable.
if (import.meta.env.SUKU_MOCK) {
  root?.setAttribute("data-dev-only", "DEAD_BRANCH_MARKER_7f3a");
}
