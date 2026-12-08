// Single-row galleries (`.gallery--row`, src/lib/cms/richtext.ts) scroll
// sideways with no scrollbar: a side with more pictures fades out
// (`data-before` and `data-after` drive the CSS in BaseHead), and on
// screens with a mouse an arrow on that side scrolls most of a view.
// Touch screens swipe; trackpads scroll as usual.
import { icon } from "./icons";

/** How much of the visible width an arrow scrolls. */
const STEP = 0.8;
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)");

function setUp(strip: HTMLElement, track: HTMLElement): void {
  const row = strip.closest<HTMLElement>(".gallery--row") ?? strip;
  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    row.dataset.before = String(track.scrollLeft > 1);
    row.dataset.after = String(track.scrollLeft < max - 1);
  };
  for (const [side, direction] of [
    ["previous", -1],
    ["next", 1],
  ] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `gallery-scroll gallery-scroll--${side}`;
    button.setAttribute(
      "aria-label",
      side === "previous" ? "Earlier pictures" : "More pictures",
    );
    button.append(icon(side === "previous" ? "chevron-left" : "chevron-right"));
    button.addEventListener("click", () => {
      track.scrollBy({
        left: direction * track.clientWidth * STEP,
        behavior: STILL.matches ? "auto" : "smooth",
      });
    });
    strip.append(button);
  }
  track.addEventListener("scroll", update, { passive: true });
  // Also catches the long bio opening (it starts hidden, at no width) and
  // pictures loading in.
  new ResizeObserver(update).observe(track);
  for (const image of track.querySelectorAll("img")) {
    image.addEventListener("load", update, { once: true });
  }
  update();
}

for (const strip of document.querySelectorAll<HTMLElement>(".gallery-strip")) {
  const track = strip.querySelector<HTMLElement>(".gallery-track");
  if (track) setUp(strip, track);
}
