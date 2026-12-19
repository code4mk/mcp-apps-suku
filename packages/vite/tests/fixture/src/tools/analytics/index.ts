import { createRuntime, isMock } from "virtual:suku/runtime";

import { card, SHARED_MARKER } from "../../shared/card.js";
import "../../shared/card.css";

const root = document.getElementById("root");
root?.appendChild(card("analytics"));
root?.setAttribute("data-entry", "analytics");
root?.setAttribute("data-shared", SHARED_MARKER);
root?.setAttribute("data-mock", String(isMock));

export const runtime = createRuntime();
