// What is under the pointer, for the hover effects (peeks, link previews,
// scrambles). Browsers report it when the pointer moves, but not, or only
// late, when the page scrolls under a still pointer, which left peeks stale.
// So this follows pointer events and, as anything scrolls, reads the element
// at the pointer again, once a frame.

type Listener = (target: Element | null, previous: Element | null) => void;

const listeners: Listener[] = [];
let current: Element | null = null;
/** Where a hovering pointer is; null for touch, or once it left the page. */
let point: { x: number; y: number } | null = null;
let queued = false;
let mounted = false;

function set(target: Element | null): void {
  if (target === current) return;
  const previous = current;
  current = target;
  for (const listener of listeners) listener(target, previous);
}

function track(event: PointerEvent): void {
  point =
    event.pointerType === "touch"
      ? null
      : { x: event.clientX, y: event.clientY };
}

function recheck(): void {
  if (!point || queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (point) set(document.elementFromPoint(point.x, point.y));
  });
}

function mount(): void {
  if (mounted) return;
  mounted = true;
  document.addEventListener("pointerover", (event) => {
    track(event);
    set(event.target instanceof Element ? event.target : null);
  });
  // Leaving the window, or a finger lifting.
  document.addEventListener("pointerout", (event) => {
    if (event.relatedTarget) return;
    point = null;
    set(null);
  });
  window.addEventListener("pointermove", track, { passive: true });
  // Scroll events do not bubble; capturing them also catches inner scrollers.
  document.addEventListener("scroll", recheck, {
    capture: true,
    passive: true,
  });
  document.addEventListener("astro:before-swap", () => {
    current = null;
  });
}

/** Last known viewport coordinates of a hovering pointer, if any. */
export function pointerPosition(): { x: number; y: number } | null {
  return point;
}

/** Call `listener` whenever the element under the pointer changes. */
export function onHover(listener: Listener): void {
  listeners.push(listener);
  mount();
}
