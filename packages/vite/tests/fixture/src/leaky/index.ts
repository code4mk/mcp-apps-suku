// Deliberately wrong: a production entry importing fixtures directly.
import mocks from "../mocks/index.js";

const root = document.getElementById("root");
root?.setAttribute("data-tools", Object.keys(mocks.tools ?? {}).join(","));
