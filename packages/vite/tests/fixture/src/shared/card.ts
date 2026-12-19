// Imported by more than one entry; must be compiled into each bundle.
export const SHARED_MARKER = "shared-card-component";

export function card(title: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "card";
  element.textContent = title;
  return element;
}
