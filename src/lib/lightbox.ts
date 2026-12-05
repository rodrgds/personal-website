// Pictures inside [data-zoom] (the long bio, posts, CV entries) open in a
// lightbox: the picture as large as the screen allows, its caption, and
// arrows (and the arrow keys) through the other pictures of the same
// gallery (a `.gallery` row from src/lib/cms/markdown.ts) or, outside one,
// the same block. Its size is set from the picture's shape before the sharper copy
// loads, so it never jumps. Click outside, Escape or the close button shut
// it. Logos, linked pictures (video thumbnails) and small icons are left
// alone; gallery thumbnails are small on purpose and always open.
import { icon, type IconName } from "./icons";

const MIN_WIDTH = 120;

interface Box {
  dialog: HTMLDialogElement;
  image: HTMLImageElement;
  caption: HTMLElement;
  count: HTMLElement;
  previous: HTMLButtonElement;
  next: HTMLButtonElement;
}

let box: Box | null = null;
let group: HTMLImageElement[] = [];
let index = 0;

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

function build(): Box {
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  // Focus lands on the dialog, not on its first arrow.
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-label", "Pictures");
  const figure = document.createElement("figure");
  const image = document.createElement("img");
  const caption = document.createElement("figcaption");
  const count = document.createElement("span");
  count.className = "count";
  caption.append(count);
  figure.append(image, caption);
  const previous = button("Previous picture", "arrow-left", "step previous");
  const next = button("Next picture", "arrow-right", "step next");
  const close = button("Close", "x", "close");
  dialog.append(figure, previous, next, close);
  previous.addEventListener("click", () => show(index - 1));
  next.addEventListener("click", () => show(index + 1));
  close.addEventListener("click", () => dialog.close());
  // A click on the backdrop or the picture closes; the controls do not.
  dialog.addEventListener("click", (event) => {
    if (!(event.target instanceof HTMLButtonElement)) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    else if (event.key === "ArrowRight") show(index + 1);
    else return;
    event.preventDefault();
  });
  document.body.append(dialog);
  return { dialog, image, caption, count, previous, next };
}

/** Width and height that fit the screen with room for the controls. */
function fit(width: number, height: number): [number, number] {
  const roomX = Math.min(window.innerWidth - 112, 1152);
  const roomY = window.innerHeight - 112;
  const scale = Math.min(roomX / width, roomY / height, 1600 / width);
  return [Math.round(width * scale), Math.round(height * scale)];
}

function show(at: number): void {
  if (!box || group.length === 0) return;
  index = (at + group.length) % group.length;
  const source = group[index];
  if (!source) return;
  const { image, caption, count } = box;
  const [width, height] = fit(
    source.naturalWidth || source.clientWidth,
    source.naturalHeight || source.clientHeight,
  );
  image.style.width = `${width}px`;
  image.style.height = `${height}px`;
  // The loaded copy first, then the sharper one in the same box.
  image.src = source.currentSrc || source.src;
  image.alt = source.alt;
  const full = larger(image.src);
  if (full !== image.src) {
    const loader = new Image();
    loader.onload = () => {
      if (group[index] === source) image.src = full;
    };
    loader.src = full;
  }
  caption.replaceChildren(captionOf(source), count);
  count.textContent = group.length > 1 ? `${index + 1} / ${group.length}` : "";
  box.previous.hidden = group.length < 2;
  box.next.hidden = group.length < 2;
}

function open(image: HTMLImageElement): void {
  box ??= build();
  const block = image.closest(".gallery") ?? image.closest("[data-zoom]");
  group = block
    ? [...block.querySelectorAll("img")].filter((each) => zoomable(each))
    : [image];
  show(Math.max(0, group.indexOf(image)));
  box.dialog.showModal();
  box.dialog.focus();
}

document.addEventListener("click", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !zoomable(image)) return;
  event.preventDefault();
  open(image);
});
