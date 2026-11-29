// Pinch out on a trackpad to leave the screen: desk mode
// (src/lib/home/desk.ts, three.js and the room), loaded on first use.
// Chrome and Firefox send a pinch as ctrl+wheel with small fractional steps;
// a mouse's ctrl+wheel (whole, large steps) keeps the browser's own zoom.
// Safari sends gesture events instead. Copies of the page in a frame (the
// monitor's) never start one of their own.

type DeskModule = typeof import("../home/desk");

let loading: Promise<DeskModule> | null = null;
let opening = false;
let pending = 0;
let pendingAt = 0;

const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Whether the page is at the browser's own zoom, not pinched in. */
const atRest = (): boolean => (window.visualViewport?.scale ?? 1) < 1.01;

const deskOpen = (): boolean => document.documentElement.dataset.desk === "on";

/** Start desk mode; false when reduced motion is on. */
export function openDesk(): boolean {
  if (reducedMotion()) return false;
  if (opening || deskOpen()) return true;
  opening = true;
  loading ??= import("../home/desk");
  void loading
    .then((module) => module.openDesk())
    .catch(() => undefined)
    .finally(() => {
      opening = false;
    });
  return true;
}

function nudge(amount: number): void {
  const now = performance.now();
  if (now - pendingAt > 400) pending = 0;
  pending += amount;
  pendingAt = now;
  // Start fetching the 3D module on the first pinch-out tick so it is already
  // in flight by the time the threshold is crossed.
  if (!reducedMotion()) loading ??= import("../home/desk");
  if (pending > 8) {
    pending = 0;
    openDesk();
  }
}

function onWheel(event: WheelEvent): void {
  if (!event.ctrlKey || event.deltaY <= 0 || deskOpen() || !atRest()) return;
  if (Number.isInteger(event.deltaY) || Math.abs(event.deltaY) > 40) return;
  nudge(event.deltaY);
}

/** Safari's pinch: GestureEvent, which is not in the DOM typings. */
interface GestureLike extends Event {
  scale: number;
}

function isGesture(event: Event): event is GestureLike {
  return "scale" in event;
}

function onGesture(event: Event): void {
  if (!isGesture(event) || event.scale >= 1 || deskOpen() || !atRest()) return;
  // Pinching out at 100% would otherwise show Safari's tab overview.
  event.preventDefault();
  nudge((1 - event.scale) * 60);
}

export function mountDesk(): void {
  if (window.self !== window.top) return;
  window.addEventListener("wheel", onWheel, { passive: true });
  window.addEventListener("gesturechange", onGesture, { passive: false });
}
