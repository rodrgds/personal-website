// Hand-drawn marks (Rough Notation) on anything with data-note: "underline"
// under "present" on /cv, "circle" round a new post's label on the home,
// "bracket" either side of the /cv nudge, and "highlight" on what a link
// pointed to (markTarget, the /uses item picked in the command menu).
// Drawn in the first time a page is seen in a session; after that, and
// with reduced motion, they are just there. Pages that reveal hidden marks
// send a "notes:show" event on document to draw them.
import { annotate } from "rough-notation";
import type { RoughAnnotation } from "rough-notation/lib/model";

import { isDark, onThemeChange } from "./theme";

type Kind = "circle" | "underline" | "bracket" | "highlight";

// Light and dark mode colours for each mark: the site's orange (--accent in
// BaseHead.astro).
const COLOURS = {
  circle: ["#bc5215", "#da702c"],
  underline: ["#bc5215", "#da702c"],
  bracket: ["#bc5215", "#da702c"],
  highlight: ["rgba(188, 82, 21, 0.3)", "rgba(218, 112, 44, 0.4)"],
} satisfies Record<Kind, [light: string, dark: string]>;

// Marks already on the page change colour with the theme: each light
// colour becomes its dark one, or back.
onThemeChange(() => {
  const dark = isDark();
  const swap = new Map(
    Object.values(COLOURS).map(([light, night]) =>
      dark ? [light, night] : [night, light],
    ),
  );
  for (const path of document.querySelectorAll("svg.rough-annotation path")) {
    const to = swap.get(path.getAttribute("stroke") ?? "");
    if (to) path.setAttribute("stroke", to);
  }
});

function isKind(value: string | undefined): value is Kind {
  return (
    value === "circle" ||
    value === "underline" ||
    value === "bracket" ||
    value === "highlight"
  );
}

/** Whether this page was already shown this session, so its marks are
 * simply there instead of being drawn again. */
function seenBefore(): boolean {
  const key = `notes:${window.location.pathname}`;
  try {
    const seen = window.sessionStorage.getItem(key) !== null;
    window.sessionStorage.setItem(key, "1");
    return seen;
  } catch {
    return false;
  }
}

// Marks already drawn. One inside something hidden (the rest of /cv before
// "show all") waits until a "notes:show" event finds it on screen.
const drawn = new WeakSet<HTMLElement>();

function draw(animate: boolean): void {
  const dark = isDark();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const notes: RoughAnnotation[] = [];
  for (const element of document.querySelectorAll<HTMLElement>("[data-note]")) {
    const kind = element.dataset.note;
    if (!isKind(kind) || drawn.has(element)) continue;
    if (element.getClientRects().length === 0) continue;
    drawn.add(element);
    notes.push(
      annotate(element, {
        type: kind,
        color: COLOURS[kind][dark ? 1 : 0],
        animate: animate && !still,
        animationDuration: 400,
        padding: kind === "underline" ? 1 : [2, 5],
        brackets: ["left", "right"],
        strokeWidth: 1.5,
        iterations: 2,
        // A bracket goes round the whole block, not each line.
        multiline: kind !== "bracket",
      }),
    );
  }
  for (const note of notes) note.show();
}

function drawOnLoad(): void {
  draw(!seenBefore());
}

if (document.readyState === "complete") drawOnLoad();
else window.addEventListener("load", drawOnLoad, { once: true });
document.addEventListener("notes:show", () => draw(true));

let target: RoughAnnotation | undefined;

/**
 * Highlight what a link pointed to: scrolled to the middle of the screen
 * first when it is off it, then marked. The last one marked goes. The
 * element should be positioned, so its text sits over the mark.
 */
export function markTarget(element: HTMLElement): void {
  target?.remove();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let shown = false;
  const show = (): void => {
    if (shown) return;
    shown = true;
    target = annotate(element, {
      type: "highlight",
      color: COLOURS.highlight[isDark() ? 1 : 0],
      animate: !still,
      animationDuration: 500,
      iterations: 1,
      multiline: true,
    });
    target.show();
  };
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= 0 && bottom <= window.innerHeight) return show();
  element.scrollIntoView({
    block: "center",
    behavior: still ? "instant" : "smooth",
  });
  if (still) return show();
  window.addEventListener("scrollend", show, { once: true });
  window.setTimeout(show, 1000);
}
