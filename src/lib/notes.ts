// Hand-drawn marks (Rough Notation) on anything with data-note: "underline"
// under "present" on /cv, "circle" round a new post's label on the home.
// Drawn in the first time a page is seen in a session; after that, and
// with reduced motion, they are just there.
import { annotate } from "rough-notation";
import type { RoughAnnotation } from "rough-notation/lib/model";

type Kind = "circle" | "underline";

// Light and dark mode colours for each mark: the site's orange (--accent in
// BaseHead.astro).
const COLOURS = {
  circle: ["#bc5215", "#da702c"],
  underline: ["#bc5215", "#da702c"],
} satisfies Record<Kind, [light: string, dark: string]>;

function isKind(value: string | undefined): value is Kind {
  return value === "circle" || value === "underline";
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

function draw(): void {
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const still =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    seenBefore();
  const notes: RoughAnnotation[] = [];
  for (const element of document.querySelectorAll<HTMLElement>("[data-note]")) {
    const kind = element.dataset.note;
    if (!isKind(kind)) continue;
    notes.push(
      annotate(element, {
        type: kind,
        color: COLOURS[kind][dark ? 1 : 0],
        animate: !still,
        animationDuration: 400,
        padding: kind === "underline" ? 1 : [2, 5],
        strokeWidth: 1.5,
        iterations: 2,
        multiline: true,
      }),
    );
  }
  for (const note of notes) note.show();
}

if (document.readyState === "complete") draw();
else window.addEventListener("load", draw, { once: true });
