// CV entry pages on touch screens: swipe the column sideways to open the
// newer entry (finger to the right) or the older one (to the left). The
// column follows the finger and the neighbour slides in beside it, built
// from its page (src/lib/cv-flip.ts); let go past a third of the screen,
// or flick, and the rest of the way plays, then the neighbour simply
// becomes the page. A new touch while that plays lands it at once. The
// column has `touch-action: pan-y pinch-zoom` (src/pages/cv/[slug].astro),
// so scrolling and zooming stay the browser's.
import {
  busy,
  entryDoc,
  neighbour,
  onBeforeStep,
  readyDoc,
  skipTransition,
  swap,
  type Side,
} from "./cv-flip";

interface Drag {
  x: number;
  y: number;
  start: number;
  /** Undecided until the finger has moved far enough to tell the axis. */
  axis?: "x" | "y";
  dx: number;
  /** Recent positions, to tell a flick from a slow drag. */
  samples: { x: number; t: number }[];
}

/** Movement before the gesture's axis is decided. */
const SLOP_PX = 10;
/** A press held this long before moving selects text or opens a menu. */
const HOLD_MS = 450;
/** Touches this close to a screen edge belong to the system's back swipe. */
const EDGE_PX = 20;
const COMMIT_SHARE = 0.3;
/** A flick, in px/ms. */
const FLICK_SPEED = 0.5;
const SAMPLE_MS = 80;

/** Neighbours' columns, built for this page; dropped at each swap. */
const panels = new Map<string, HTMLElement>();
let drag: Drag | null = null;
/** The panel on screen during this drag. */
let shown: HTMLElement | null = null;
/** A release still playing out; finishing it lands it at once. */
let landing: { finish: () => void } | null = null;
/** A committed swipe waiting for its neighbour to load. */
let waiting = false;

function column(): HTMLElement | null {
  return document.querySelector("main:not([inert])");
}

function sideOf(dx: number): Side {
  return dx > 0 ? "newer" : "older";
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The neighbour's column as a fixed, inert copy waiting off-screen.
function panel(href: string): HTMLElement | null {
  const path = new URL(href).pathname;
  const built = panels.get(path);
  if (built) return built;
  const source = readyDoc(href)?.querySelector("main");
  if (!source) return null;
  const copy = document.importNode(source, true);
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  // Lazy pictures off-screen would stay blank while they slide in.
  for (const image of copy.querySelectorAll("img")) image.loading = "eager";
  Object.assign(copy.style, {
    position: "fixed",
    margin: "0",
    overflow: "hidden",
    pointerEvents: "none",
    // The real column carries the name for the slide between entries.
    viewTransitionName: "none",
    visibility: "hidden",
  });
  document.body.append(copy);
  panels.set(path, copy);
  return copy;
}

// The copy becomes the page's column: no longer fixed, inert or hidden.
function adopt(copy: HTMLElement, href: string): void {
  copy.getAnimations().forEach((animation) => animation.cancel());
  copy.removeAttribute("style");
  copy.removeAttribute("aria-hidden");
  copy.inert = false;
  panels.delete(new URL(href).pathname);
}

// Lines a panel up with the column where it rests, one screen to the side.
// The copy's first line goes where the column's is: its own top margin
// would not collapse into the page the way the column's does.
function place(copy: HTMLElement): void {
  const main = column();
  if (!main) return;
  const moved = main.style.transform;
  main.style.transform = "";
  const rect = main.getBoundingClientRect();
  const firstTop = main.firstElementChild?.getBoundingClientRect().top;
  main.style.transform = moved;
  const first = copy.firstElementChild;
  const margin =
    first instanceof HTMLElement
      ? parseFloat(getComputedStyle(first).marginTop)
      : 0;
  const top = Math.max(0, firstTop ?? rect.top);
  Object.assign(copy.style, {
    top: `${top - margin}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${window.innerHeight - top + margin}px`,
  });
}

function offset(side: Side, dx: number): number {
  return side === "newer" ? dx - window.innerWidth : dx + window.innerWidth;
}

function show(dx: number): void {
  const main = column();
  if (!main) return;
  main.style.transform = `translateX(${dx}px)`;
  const side = sideOf(dx);
  const href = dx === 0 ? undefined : neighbour(side);
  const copy = href ? panel(href) : null;
  if (shown && shown !== copy) {
    shown.style.visibility = "hidden";
    shown = null;
  }
  if (!copy) return;
  if (!shown) {
    place(copy);
    copy.style.visibility = "visible";
    shown = copy;
  }
  copy.style.transform = `translateX(${offset(side, dx)}px)`;
}

function rest(): void {
  const main = column();
  if (main) main.style.transform = "";
  if (shown) shown.style.visibility = "hidden";
  shown = null;
}

function speed(samples: Drag["samples"]): number {
  const last = samples.at(-1);
  const first = samples.find(
    (sample) => last && last.t - sample.t <= SAMPLE_MS,
  );
  if (!first || !last || last.t === first.t) return 0;
  return (last.x - first.x) / (last.t - first.t);
}

// Plays the rest of the way from `from` to `to`, then `done`; a new touch or
// key calls `finish` and lands it at once.
function settle(
  from: number,
  to: number,
  velocity: number,
  done: () => void,
): void {
  const main = column();
  const side = sideOf(from);
  // Faster fingers finish sooner, within limits that still read as motion.
  const distance = Math.abs(to - from);
  const duration = Math.min(
    320,
    Math.max(140, Math.abs(velocity) > 0 ? distance / Math.abs(velocity) : 320),
  );
  const timing: KeyframeAnimationOptions = {
    duration,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    fill: "forwards",
  };
  const moves: Animation[] = [];
  if (main && !reducedMotion()) {
    moves.push(
      main.animate(
        [
          { transform: `translateX(${from}px)` },
          { transform: `translateX(${to}px)` },
        ],
        timing,
      ),
    );
    if (shown) {
      moves.push(
        shown.animate(
          [
            { transform: `translateX(${offset(side, from)}px)` },
            { transform: `translateX(${offset(side, to)}px)` },
          ],
          timing,
        ),
      );
    }
  }
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    landing = null;
    // Where the slide ends, held once its animations go.
    if (main) main.style.transform = `translateX(${to}px)`;
    if (shown) shown.style.transform = `translateX(${offset(side, to)}px)`;
    moves.forEach((move) => move.cancel());
    done();
  };
  landing = { finish };
  void Promise.all(moves.map((move) => move.finished)).then(finish, () => {});
}

function commit(href: string, copy: HTMLElement | null): void {
  const doc = readyDoc(href);
  if (doc && copy) {
    const firstAt =
      parseFloat(copy.style.top) +
      parseFloat(getComputedStyle(copy.firstElementChild ?? copy).marginTop);
    shown = null;
    adopt(copy, href);
    swap(doc, href, { main: copy, push: true, firstAt });
    return;
  }
  // Not read yet: the column has gone, the neighbour comes as soon as it
  // is there.
  waiting = true;
  void entryDoc(href).then((loaded) => {
    waiting = false;
    if (!loaded) {
      window.location.assign(href);
      return;
    }
    rest();
    swap(loaded, href, { push: true, scrollY: 0 });
  });
}

function release(): void {
  const current = drag;
  drag = null;
  if (!current || current.axis !== "x") return;
  const velocity = speed(current.samples);
  const href = current.dx === 0 ? undefined : neighbour(sideOf(current.dx));
  const flicked =
    Math.abs(velocity) > FLICK_SPEED &&
    Math.sign(velocity) === Math.sign(current.dx);
  const commits =
    href !== undefined &&
    (Math.abs(current.dx) > window.innerWidth * COMMIT_SHARE || flicked);
  if (!href || !commits) {
    settle(current.dx, 0, velocity, rest);
    return;
  }
  const copy = shown;
  settle(current.dx, Math.sign(current.dx) * window.innerWidth, velocity, () =>
    commit(href, copy),
  );
}

function scrollsSideways(
  target: EventTarget | null,
  main: HTMLElement,
): boolean {
  let element = target instanceof Element ? target : null;
  while (element && element !== main) {
    const overflow = getComputedStyle(element).overflowX;
    if (
      element.scrollWidth > element.clientWidth &&
      (overflow === "auto" || overflow === "scroll")
    ) {
      return true;
    }
    element = element.parentElement;
  }
  return false;
}

onBeforeStep(() => landing?.finish());

// The panels belong to the page they were built for.
document.addEventListener("page:swap", () => {
  for (const copy of panels.values()) copy.remove();
  panels.clear();
  shown = null;
});

document.addEventListener(
  "touchstart",
  (event) => {
    // A touch on the panel still sliding in lands it and moves it on.
    const wasLanding = landing !== null;
    landing?.finish();
    skipTransition();
    drag = null;
    const main = column();
    const touch = event.touches[0];
    if (
      !main ||
      waiting ||
      !(event.target instanceof Node) ||
      !(main.contains(event.target) || wasLanding) ||
      event.touches.length !== 1 ||
      !touch ||
      touch.clientX < EDGE_PX ||
      touch.clientX > window.innerWidth - EDGE_PX ||
      (window.visualViewport?.scale ?? 1) > 1.01 ||
      document.querySelector("dialog[open]") ||
      scrollsSideways(event.target, main)
    ) {
      return;
    }
    // The body clips the moving column (src/pages/cv/[slug].astro) at the
    // screen's edges, wherever the column sits.
    const gap = Math.max(0, document.body.getBoundingClientRect().left);
    document.body.style.overflowClipMargin = `${gap}px`;
    drag = {
      x: touch.clientX,
      y: touch.clientY,
      start: event.timeStamp,
      dx: 0,
      samples: [],
    };
    const sides: Side[] = ["newer", "older"];
    for (const side of sides) {
      const href = neighbour(side);
      if (href) void entryDoc(href);
    }
  },
  { passive: true },
);

document.addEventListener(
  "touchmove",
  (event) => {
    const touch = event.touches[0];
    if (!drag) return;
    if (!touch || event.touches.length !== 1) {
      if (drag.axis === "x") release();
      drag = null;
      return;
    }
    const dx = touch.clientX - drag.x;
    const dy = touch.clientY - drag.y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < SLOP_PX) return;
      if (
        busy() ||
        Math.abs(dx) <= Math.abs(dy) ||
        event.timeStamp - drag.start > HOLD_MS
      ) {
        drag = null;
        return;
      }
      drag.axis = "x";
    }
    if (event.cancelable) event.preventDefault();
    // Past the first or last entry, the column gives a little and no more.
    const free = neighbour(sideOf(dx)) ? dx : dx / 4;
    drag.dx = free;
    drag.samples.push({ x: touch.clientX, t: event.timeStamp });
    if (drag.samples.length > 8) drag.samples.shift();
    if (!reducedMotion()) show(free);
  },
  { passive: false },
);

document.addEventListener("touchend", release);
document.addEventListener("touchcancel", () => {
  const current = drag;
  drag = null;
  if (current?.axis === "x") settle(current.dx, 0, 0, rest);
});

// Back to this page from the history cache: whatever was under way lands.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  drag = null;
  landing?.finish();
  rest();
});
