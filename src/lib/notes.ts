// Hand-drawn marks (Rough Notation) on anything with data-note: "underline"
// under "present" on /cv, "circle" round a new post's label on the home,
// "bracket" either side of the /cv nudge.
// Drawn in the first time a page is seen in a session; after that, and
// with reduced motion, they are just there. Pages that reveal hidden marks
// send a "notes:show" event on document to draw them.
import { annotate } from "rough-notation";
import type { RoughAnnotation } from "rough-notation/lib/model";

import { isDark, onThemeChange } from "./theme";

type Kind = "circle" | "underline" | "bracket";

// Light and dark mode colours for each mark: the site's orange (--accent in
// BaseHead.astro).
const COLOURS = {
  circle: ["#bc5215", "#da702c"],
  underline: ["#bc5215", "#da702c"],
  bracket: ["#bc5215", "#da702c"],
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
  return value === "circle" || value === "underline" || value === "bracket";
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
