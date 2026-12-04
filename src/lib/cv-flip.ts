// CV entry pages: the left and right arrow keys open the newer and older
// entries (the side links, rel="prev" and rel="next"). Keyboard flips skip
// the view transition so paging through stays instant; a click slides.
let byKeyboard = false;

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
  byKeyboard = true;
  window.location.assign(link.href);
});

window.addEventListener("pageswap", (event) => {
  if (byKeyboard && event instanceof PageSwapEvent) {
    event.viewTransition?.skipTransition();
  }
});
