// CV entry pages: the left and right arrow keys open the newer and older
// entries (the side links, rel="prev" and rel="next"). Keyboard flips skip
// the view transition so paging through stays instant; a click slides.
let instant = false;

/** Opens another entry without the slide: keyboard flips, and swipes,
 * which have already moved the page themselves (src/lib/cv-swipe.ts). */
export function flipTo(href: string): void {
  instant = true;
  window.location.assign(href);
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const rel =
    event.key === "ArrowLeft"
      ? "prev"
      : event.key === "ArrowRight"
        ? "next"
        : undefined;
  // The lightbox uses the arrow keys for its own pictures.
  if (
    !rel ||
    event.defaultPrevented ||
    document.querySelector("dialog[open]")
  ) {
    return;
  }
  const focused = event.target;
  if (
    focused instanceof HTMLElement &&
    (focused.isContentEditable ||
      focused.closest("input, textarea, select, [role=slider]"))
  ) {
    return;
  }
  const link = document.querySelector<HTMLAnchorElement>(
    `a.side[rel="${rel}"]`,
  );
  if (!link) return;
  event.preventDefault();
  flipTo(link.href);
});

window.addEventListener("pageswap", (event) => {
  if (instant && event instanceof PageSwapEvent) {
    event.viewTransition?.skipTransition();
  }
});

// Back to this page from the history cache: a later click slides again.
window.addEventListener("pageshow", () => {
  instant = false;
});
