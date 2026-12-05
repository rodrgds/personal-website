// Pictures inside [data-zoom] (the long bio, posts, CV entries) open in a
// lightbox: the picture as large as the screen allows, its caption, and
// the other pictures of the same gallery (a `.gallery` row from
// src/lib/cms/markdown.ts) or, outside one, the same block. A finger drags
// the row of pictures 1:1 and a flick or a long enough drag moves to the
// next; arrows (hidden on touch screens, where they only take room) and the
// arrow keys slide the same way. Each picture's size is set from its shape
// before the sharper copy loads, so it never jumps. Click outside, Escape
// or the close button shut it. Logos, linked pictures (video thumbnails)
// and small icons are left alone; gallery thumbnails are small on purpose
// and always open.
import { icon, type IconName } from "./icons";

const MIN_WIDTH = 120;
/** Space between pictures while they slide, in px. */
const GAP = 24;
const SLIDE_MS = 280;
/** Same query as the CSS that hides the arrows. */
const TOUCH = window.matchMedia("(hover: none), (max-width: 40rem)");
const STILL = window.matchMedia("(prefers-reduced-motion: reduce)");

interface Slide {
  figure: HTMLElement;
  image: HTMLImageElement;
  caption: HTMLElement;
}

interface Box {
  dialog: HTMLDialogElement;
  track: HTMLElement;
  /** Previous, current and next, left to right. */
  slides: [Slide, Slide, Slide];
  previous: HTMLButtonElement;
  next: HTMLButtonElement;
}

let box: Box | null = null;
let group: HTMLImageElement[] = [];
let index = 0;
/** The step a running slide will land on, applied early if interrupted. */
let landing: (() => void) | null = null;

/** A bigger copy of a /media picture; other sources stay as they are. */
function larger(src: string): string {
  const url = new URL(src, window.location.href);
  if (
    url.origin === window.location.origin &&
    url.pathname.startsWith("/media/")
  ) {
    url.searchParams.set("width", "1600");
  }
  return url.toString();
}

function zoomable(image: HTMLImageElement): boolean {
  return (
    Boolean(image.closest("[data-zoom]")) &&
    !image.closest("a") &&
    !image.classList.contains("logo") &&
    (Boolean(image.closest(".gallery")) || image.clientWidth >= MIN_WIDTH)
  );
}

function captionOf(image: HTMLImageElement): string {
  const figure = image.closest("figure");
  return figure?.querySelector("figcaption")?.textContent?.trim() || image.alt;
}

function button(label: string, glyph: IconName, className: string) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.setAttribute("aria-label", label);
  element.append(icon(glyph));
  return element;
}

function slide(): Slide {
  const figure = document.createElement("figure");
  const image = document.createElement("img");
  image.draggable = false;
  const caption = document.createElement("figcaption");
  figure.append(image, caption);
  return { figure, image, caption };
}

function build(): Box {
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  // Focus lands on the dialog, not on its first arrow.
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-label", "Pictures");
  const track = document.createElement("div");
  track.className = "track";
  const slides: [Slide, Slide, Slide] = [slide(), slide(), slide()];
  slides.forEach((each, at) => {
    each.figure.style.setProperty("--at", String(at - 1));
    if (at !== 1) each.figure.setAttribute("aria-hidden", "true");
    track.append(each.figure);
  });
  const previous = button("Previous picture", "arrow-left", "step previous");
  const next = button("Next picture", "arrow-right", "step next");
  const close = button("Close", "x", "close");
  dialog.append(track, previous, next, close);
  previous.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  close.addEventListener("click", () => dialog.close());
  // A click on the backdrop or the picture closes; the controls do not.
  dialog.addEventListener("click", (event) => {
    if (!(event.target instanceof HTMLButtonElement)) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "ArrowRight") go(1);
    else return;
    event.preventDefault();
  });
  dialog.addEventListener("close", () => landing?.());
  document.body.append(dialog);
  const made = { dialog, track, slides, previous, next };
  swipe(made);
  return made;
}

/** Width and height that fit the screen with room for the controls. */
function fit(width: number, height: number): [number, number] {
  // Touch screens have no side arrows, so the picture takes the full width.
  const roomX = TOUCH.matches
    ? window.innerWidth - 32
    : Math.min(window.innerWidth - 112, 1152);
  const roomY = window.innerHeight - (TOUCH.matches ? 144 : 112);
  const scale = Math.min(roomX / width, roomY / height, 1600 / width);
  return [Math.round(width * scale), Math.round(height * scale)];
}

function wrap(at: number): number {
  return (at + group.length) % group.length;
}

/** Puts `group[at]` in a slide; the middle one also gets the sharper copy. */
function fill(target: Slide, at: number, sharp: boolean): void {
  const source = group[wrap(at)];
  if (!source) return;
  const { image, caption } = target;
  const [width, height] = fit(
    source.naturalWidth || source.clientWidth,
    source.naturalHeight || source.clientHeight,
  );
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  caption.style.width = `${width}px`;
  const loaded = source.currentSrc || source.src;
  const full = larger(loaded);
  // Keep a sharper copy already in place (it came in as a neighbour).
  if (image.src !== full) image.src = loaded;
  image.alt = source.alt;
  if (sharp && full !== image.src) {
    const loader = new Image();
    loader.onload = () => {
      if (group[index] === source) image.src = full;
    };
    loader.src = full;
  }
  const count = document.createElement("span");
  count.className = "count";
  count.textContent =
    group.length > 1 ? `${wrap(at) + 1} / ${group.length}` : "";
  caption.replaceChildren(captionOf(source), count);
}

function render(): void {
  if (!box) return;
  const [before, current, after] = box.slides;
  fill(current, index, true);
  fill(before, index - 1, false);
  fill(after, index + 1, false);
  box.previous.hidden = group.length < 2;
  box.next.hidden = group.length < 2;
  box.track.style.transition = "none";
  box.track.style.transform = "";
  // Commit the reset, so a slide started right after moves from here.
  void box.track.offsetWidth;
}

/** One slide width, the distance between two pictures. */
function stride(): number {
  return window.innerWidth + GAP;
}

/** Slides the track to the next (1) or previous (-1) picture. */
function go(step: 1 | -1): void {
  if (!box || group.length < 2) return;
  landing?.();
  const track = box.track;
  const land = () => {
    if (landing !== land) return;
    landing = null;
    index = wrap(index + step);
    render();
  };
  landing = land;
  if (STILL.matches) {
    land();
    return;
  }
  track.style.transition = `transform ${SLIDE_MS}ms var(--ease-out)`;
  track.style.transform = `translateX(${-step * stride()}px)`;
  track.addEventListener("transitionend", land, { once: true });
  // In case the transition never runs (hidden tab, same position).
  window.setTimeout(land, SLIDE_MS + 80);
}

/** The track follows a finger; a flick or a third of the screen commits. */
function swipe(target: Box): void {
  const { dialog, track } = target;
  let start: { x: number; y: number; id: number } | null = null;
  let dragging = false;
  let samples: { x: number; t: number }[] = [];

  const end = (event: PointerEvent, cancelled: boolean) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const was = dragging;
    start = null;
    dragging = false;
    if (!was) return;
    // A drag is not a click: keep the dialog open if one follows.
    const swallow = (click: Event) => click.stopPropagation();
    dialog.addEventListener("click", swallow, { capture: true, once: true });
    window.setTimeout(
      () => dialog.removeEventListener("click", swallow, { capture: true }),
      100,
    );
    const first = samples[0];
    const last = samples.at(-1);
    const speed =
      first && last && last.t > first.t
        ? (last.x - first.x) / (last.t - first.t)
        : 0;
    const far = Math.abs(dx) > window.innerWidth / 3;
    const flick = Math.abs(speed) > 0.35 && Math.sign(speed) === Math.sign(dx);
    if (!cancelled && group.length > 1 && (far || flick)) {
      go(dx < 0 ? 1 : -1);
    } else {
      track.style.transition = `transform ${SLIDE_MS}ms var(--ease-out)`;
      track.style.transform = "";
    }
  };

  dialog.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    // Pinched in: the browser pans the zoomed picture instead.
    if ((window.visualViewport?.scale ?? 1) > 1.01) return;
    if (event.target instanceof Element && event.target.closest("button"))
      return;
    landing?.();
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    samples = [{ x: event.clientX, t: event.timeStamp }];
  });
  dialog.addEventListener("pointermove", (event) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      dragging = true;
      dialog.setPointerCapture(event.pointerId);
      track.style.transition = "none";
    }
    samples.push({ x: event.clientX, t: event.timeStamp });
    // Only the last 100ms count towards a flick.
    samples = samples.filter((each) => event.timeStamp - each.t < 100);
    // One picture: it gives a little, then springs back.
    const moved = group.length > 1 ? dx : dx / 4;
    track.style.transform = `translateX(${moved}px)`;
  });
  dialog.addEventListener("pointerup", (event) => end(event, false));
  dialog.addEventListener("pointercancel", (event) => end(event, true));
}

function open(image: HTMLImageElement): void {
  box ??= build();
  const block = image.closest(".gallery") ?? image.closest("[data-zoom]");
  group = block
    ? [...block.querySelectorAll("img")].filter((each) => zoomable(each))
    : [image];
  index = Math.max(0, group.indexOf(image));
  render();
  box.dialog.showModal();
  box.dialog.focus();
}

// A turned phone or a resized window: fit the pictures again.
window.addEventListener("resize", () => {
  if (box?.dialog.open) render();
});

document.addEventListener("click", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !zoomable(image)) return;
  event.preventDefault();
  open(image);
});
