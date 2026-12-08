// A floating card beside a link (link previews in peek.ts, hover scenes in
// scenes.ts): under it, or above when there is no room below, kept on
// screen, and growing out of the link.

const GAP = 6;
const EDGE = 8;

export function placeNear(anchor: Element, box: HTMLElement): void {
  const link = anchor.getBoundingClientRect();
  const left = Math.max(
    EDGE,
    Math.min(
      Math.max(EDGE, link.left),
      window.innerWidth - box.offsetWidth - EDGE,
    ),
  );
  const below = link.bottom + GAP;
  const top =
    below + box.offsetHeight > window.innerHeight - EDGE &&
    link.top - GAP - box.offsetHeight > EDGE
      ? link.top - GAP - box.offsetHeight
      : below;
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
  box.style.transformOrigin = `${link.left - left}px ${top < link.top ? "100%" : "0"}`;
}
