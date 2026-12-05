// CV entry pages on touch screens: swipe the column sideways to open the
// newer entry (finger to the right) or the older one (to the left). The
// column follows the finger and the neighbour slides in beside it, read
// from its own page; let go past a third of the screen, or flick, and the
// rest of the way plays before the neighbour opens. The column has
// `touch-action: pan-y pinch-zoom` (src/pages/cv/[slug].astro), so
// scrolling and zooming stay the browser's.
import { flipTo } from "./cv-flip";

type Side = "newer" | "older";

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

const main = document.querySelector("main");
const panels = new Map<string, Promise<HTMLElement | null>>();
const prerendered = new Set<string>();
let drag: Drag | null = null;
let busy = false;

function neighbour(side: Side): string | undefined {
  return document.querySelector<HTMLAnchorElement>(`a.side.${side}`)?.href;
}

function sideOf(dx: number): Side {
  return dx > 0 ? "newer" : "older";
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The neighbour's column, read from its page (prefetched by the speculation
// rules) into a fixed, inert copy that waits off-screen.
function panel(href: string): Promise<HTMLElement | null> {
  const cached = panels.get(href);
  if (cached) return cached;
  const built = fetch(href)
    .then((response) => (response.ok ? response.text() : ""))
    .then((html) => {
      const source = new DOMParser()
        .parseFromString(html, "text/html")
        .querySelector("main");
      if (!source) return null;
      const copy = document.importNode(source, true);
      copy.inert = true;
      copy.setAttribute("aria-hidden", "true");
      for (const element of copy.querySelectorAll("[id]")) {
        element.removeAttribute("id");
      }
      // Lazy pictures off-screen would stay blank while they slide in.
      for (const image of copy.querySelectorAll("img")) image.loading = "eager";
      Object.assign(copy.style, {
        position: "fixed",
        margin: "0",
        overflow: "hidden",
        pointerEvents: "none",
        viewTransitionName: "none",
        visibility: "hidden",
      });
      document.body.append(copy);
      return copy;
    })
    .catch(() => null);
  panels.set(href, built);
  return built;
}

// Lines a panel up with the column, one screen to the side of it.
function place(copy: HTMLElement): void {
  if (!main) return;
  const rect = main.getBoundingClientRect();
  const top = Math.max(0, rect.top);
  Object.assign(copy.style, {
    top: `${top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${window.innerHeight - top}px`,
  });
}

function offset(side: Side, dx: number): number {
  return side === "newer" ? dx - window.innerWidth : dx + window.innerWidth;
}

let shown: HTMLElement | null = null;

function show(dx: number): void {
  if (!main) return;
  main.style.transform = `translateX(${dx}px)`;
  const href = dx === 0 ? undefined : neighbour(sideOf(dx));
  if (!href) return;
  const side = sideOf(dx);
  void panel(href).then((copy) => {
    if (!copy || !drag) return;
    if (shown !== copy) {
      if (shown) shown.style.visibility = "hidden";
      place(copy);
      copy.style.visibility = "visible";
      shown = copy;
    }
    copy.style.transform = `translateX(${offset(side, drag.dx)}px)`;
  });
}

function reset(): void {
  if (!main) return;
  main.getAnimations().forEach((animation) => animation.cancel());
  main.style.transform = "";
  if (shown) {
    shown.getAnimations().forEach((animation) => animation.cancel());
    shown.style.visibility = "hidden";
    shown = null;
  }
  document.documentElement.style.overflowX = "";
  busy = false;
}

// Asks the browser to render the neighbour ahead, once a swipe is likely to
// land there. Not for every neighbour up front: a prerendered page runs its
// analytics as if it had been visited.
function prerender(href: string): void {
  if (
    prerendered.has(href) ||
    !HTMLScriptElement.supports("speculationrules")
  ) {
    return;
  }
  prerendered.add(href);
  const rules = document.createElement("script");
  rules.type = "speculationrules";
  rules.textContent = JSON.stringify({
    prerender: [{ urls: [href], eagerness: "immediate" }],
  });
  document.head.append(rules);
}

function scrollsSideways(target: EventTarget | null): boolean {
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

function speed(samples: Drag["samples"]): number {
  const last = samples.at(-1);
  const first = samples.find(
    (sample) => last && last.t - sample.t <= SAMPLE_MS,
  );
  if (!first || !last || last.t === first.t) return 0;
  return (last.x - first.x) / (last.t - first.t);
}

async function settle(to: number, velocity: number): Promise<void> {
  if (!main || !drag) return;
  const from = drag.dx;
  const side = sideOf(from);
  // Faster fingers finish sooner, within limits that still read as motion.
  const rest = Math.abs(to - from);
  const duration = Math.min(
    320,
    Math.max(140, Math.abs(velocity) > 0 ? rest / Math.abs(velocity) : 320),
  );
  const timing: KeyframeAnimationOptions = {
    duration,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    fill: "forwards",
  };
  const moves = [
    main.animate(
      [
        { transform: `translateX(${from}px)` },
        { transform: `translateX(${to}px)` },
      ],
      timing,
    ),
  ];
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
  await Promise.all(moves.map((move) => move.finished)).catch(() => {});
}

async function release(): Promise<void> {
  const current = drag;
  if (!current || current.axis !== "x") {
    drag = null;
    return;
  }
  const velocity = speed(current.samples);
  const href = current.dx === 0 ? undefined : neighbour(sideOf(current.dx));
  const flicked =
    Math.abs(velocity) > FLICK_SPEED &&
    Math.sign(velocity) === Math.sign(current.dx);
  const commit =
    href &&
    (Math.abs(current.dx) > window.innerWidth * COMMIT_SHARE || flicked);
  busy = true;
  if (!commit) {
    await settle(0, velocity);
    drag = null;
    reset();
    return;
  }
  prerender(href);
  if (!reducedMotion()) {
    await settle(Math.sign(current.dx) * window.innerWidth, velocity);
  }
  drag = null;
  flipTo(href);
}

main?.addEventListener(
  "touchstart",
  (event) => {
    drag = null;
    const touch = event.touches[0];
    if (
      busy ||
      event.touches.length !== 1 ||
      !touch ||
      touch.clientX < EDGE_PX ||
      touch.clientX > window.innerWidth - EDGE_PX ||
      (window.visualViewport?.scale ?? 1) > 1.01 ||
      document.querySelector("dialog[open]") ||
      scrollsSideways(event.target)
    ) {
      return;
    }
    drag = {
      x: touch.clientX,
      y: touch.clientY,
      start: event.timeStamp,
      dx: 0,
      samples: [],
    };
    // Starts reading both neighbours while the finger is still deciding.
    const sides: Side[] = ["newer", "older"];
    for (const side of sides) {
      const href = neighbour(side);
      if (href) void panel(href);
    }
  },
  { passive: true },
);

main?.addEventListener(
  "touchmove",
  (event) => {
    const touch = event.touches[0];
    if (!drag || !touch || event.touches.length !== 1) {
      if (drag?.axis === "x") void release();
      else drag = null;
      return;
    }
    const dx = touch.clientX - drag.x;
    const dy = touch.clientY - drag.y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < SLOP_PX) return;
      if (
        Math.abs(dx) <= Math.abs(dy) ||
        event.timeStamp - drag.start > HOLD_MS
      ) {
        drag = null;
        return;
      }
      drag.axis = "x";
      document.documentElement.style.overflowX = "clip";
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

main?.addEventListener("touchend", () => void release());
main?.addEventListener("touchcancel", () => {
  if (!drag || drag.axis !== "x") {
    drag = null;
    return;
  }
  busy = true;
  void settle(0, 0).then(() => {
    drag = null;
    reset();
  });
});

// Back to this page from the history cache: the column is where it was
// left, off-screen, so it comes back.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    drag = null;
    reset();
  }
});
