// Hover scenes: a link with data-scene="<name>" (picked per link in the
// CMS, cms/src/scenes.ts) plays a small animated card instead of a link
// preview, from hover or keyboard focus. The card is the link preview's
// (.link-peek, placed by float.ts); the scene draws its stage, and its CSS
// animations run once, from the moment it shows.
//
// A new scene: name it in cms/src/scenes.ts, write src/lib/scenes/<name>.ts
// (returning its stage) with its CSS, and list it in SCENES below.
import type { HoverScene } from "../../cms/src/scenes";
import { isHoverScene } from "../../cms/src/scenes";
import { placeNear } from "./float";
import { cvFolder } from "./scenes/cv-folder";

const SCENES = {
  "cv-folder": cvFolder,
} satisfies Record<HoverScene, () => HTMLElement>;

/** So passing over a link does not start a scene. */
const DWELL_MS = 120;

let box: HTMLElement | null = null;
let current: HTMLAnchorElement | null = null;
let timer = 0;

function hide(): void {
  window.clearTimeout(timer);
  current = null;
  box?.remove();
  box = null;
}

function show(anchor: HTMLAnchorElement): void {
  const name = anchor.dataset.scene;
  if (!isHoverScene(name)) return;
  // A new card each time, so the animation starts over.
  box?.remove();
  box = document.createElement("div");
  box.className = "link-peek link-scene";
  box.setAttribute("aria-hidden", "true");
  box.append(SCENES[name]());
  document.body.append(box);
  placeNear(anchor, box);
}

function start(anchor: HTMLAnchorElement): void {
  if (anchor === current) return;
  hide();
  current = anchor;
  timer = window.setTimeout(() => {
    if (current === anchor) show(anchor);
  }, DWELL_MS);
}

const sceneLinkOf = (node: EventTarget | null): HTMLAnchorElement | null =>
  node instanceof Element ? node.closest("a[data-scene]") : null;

if (window.matchMedia("(hover: hover)").matches) {
  document.addEventListener("pointerover", (event) => {
    const anchor = sceneLinkOf(event.target);
    if (anchor) start(anchor);
  });
  document.addEventListener("pointerout", (event) => {
    const anchor = sceneLinkOf(event.target);
    if (
      anchor &&
      anchor === current &&
      !anchor.contains(sceneLinkOf(event.relatedTarget))
    ) {
      hide();
    }
  });
}
document.addEventListener("focusin", (event) => {
  // Keyboard focus only: a tap focuses the link it is about to follow.
  const anchor = sceneLinkOf(event.target);
  if (anchor?.matches(":focus-visible")) start(anchor);
  else if (current) hide();
});
document.addEventListener("focusout", () => {
  if (current) hide();
});
document.addEventListener("click", hide);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hide();
});
window.addEventListener("scroll", hide, { passive: true });
