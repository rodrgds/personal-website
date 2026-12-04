// Link previews: hover or focus a link and a plain box under it shows the
// page's picture, title and description. Pages on this site are read from
// their own meta tags; other sites come through /api/link-preview. Links in
// the header, on this page (#...), or inside [data-no-peek] get none.
// Styles live in BaseHead.astro (.link-peek).
//
// Previews load before they are asked for: once the pointer comes near a
// link on screen, a few at a time, with the hovered link first and its
// picture fetched as soon as its address is known.
import { isJsonObject, isJsonString, parseJson } from "./json";

interface Preview {
  title?: string;
  description?: string;
  image?: string;
  /** A logo to show beside the title when there is no picture. */
  icon?: { src: string; classes: string };
  source: string;
}

const DWELL_MS = 120;
/** How close the pointer comes before a link's preview starts loading. */
const NEAR_PX = 100;
const MAX_LOADING = 3;
const cache = new Map<string, Promise<Preview | null>>();
/** Previews waiting for a free slot, oldest first. */
const waiting = new Map<string, () => void>();
let loading = 0;
let box: HTMLElement | null = null;
let current: HTMLAnchorElement | null = null;
let timer = 0;
/** When the last preview closed, to skip the next one's entrance. */
let closedAt = Number.NEGATIVE_INFINITY;

function target(anchor: HTMLAnchorElement): URL | null {
  if (anchor.closest("header, [data-no-peek]")) return null;
  let url: URL;
  try {
    url = new URL(anchor.href);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const here = new URL(window.location.href);
  if (url.origin === here.origin && url.pathname === here.pathname) return null;
  // Files (PDFs, feeds) have no page to read.
  if (url.origin === here.origin && /\.\w+$/.test(url.pathname)) return null;
  return url;
}

async function readOwnPage(url: URL): Promise<Preview | null> {
  const response = await fetch(url, { headers: { accept: "text/html" } });
  if (!response.ok) return null;
  if (!response.headers.get("content-type")?.includes("text/html")) return null;
  const page = new DOMParser().parseFromString(
    await response.text(),
    "text/html",
  );
  const meta = (key: string): string | undefined =>
    page
      .querySelector(`meta[property="${key}"], meta[name="${key}"]`)
      ?.getAttribute("content") ?? undefined;
  return {
    // Without the " | Rodrigo Dias" every page title ends with.
    title: (page.title || meta("og:title"))?.replace(/ \| Rodrigo Dias$/, ""),
    description: meta("description"),
    image: ownImage(meta("og:image")),
    icon: iconOf(page),
    source: url.pathname,
  };
}

/** Another site's picture, only over https: a preview cached before the
 * server dropped local addresses may still name http://localhost. */
function httpsImage(value: string | undefined): string | undefined {
  if (!value?.startsWith("https://")) return undefined;
  return value;
}

/** A page of this site's picture, loaded from this origin: only its path
 * is kept, so an absolute URL with another host (once the server's own
 * localhost) never has the browser reach elsewhere. */
function ownImage(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const parsed = new URL(value, window.location.href);
    return parsed.pathname + parsed.search;
  } catch {
    return undefined;
  }
}

function iconOf(page: Document): Preview["icon"] {
  const tag = page.querySelector('meta[name="preview-icon"]');
  const src = tag?.getAttribute("content");
  return src
    ? { src, classes: tag?.getAttribute("data-classes") ?? "logo" }
    : undefined;
}

async function readOtherSite(url: URL): Promise<Preview | null> {
  const response = await fetch(
    `/api/link-preview?url=${encodeURIComponent(url.toString())}`,
  );
  if (!response.ok) return null;
  const data = parseJson(await response.text());
  if (!data || !isJsonObject(data)) return null;
  const text = (key: string): string | undefined => {
    const value = data[key];
    return isJsonString(value) ? value : undefined;
  };
  return {
    title: text("title"),
    description: text("description"),
    image: httpsImage(text("image")),
    source: text("domain") ?? url.hostname,
  };
}

async function read(url: URL): Promise<Preview | null> {
  const preview = await (
    url.origin === window.location.origin
      ? readOwnPage(url)
      : readOtherSite(url)
  ).catch(() => null);
  // The picture loads now, so it is there when the box opens.
  if (preview?.image) {
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.src = preview.image;
  }
  return preview;
}

function pump(): void {
  for (const [key, run] of waiting) {
    if (loading >= MAX_LOADING) return;
    waiting.delete(key);
    run();
  }
}

/** A link's preview: loaded now when `urgent`, otherwise when a slot frees. */
function load(url: URL, urgent = false): Promise<Preview | null> {
  const key = url.origin + url.pathname + url.search;
  const known = cache.get(key);
  if (known) {
    const run = urgent ? waiting.get(key) : undefined;
    if (run) {
      waiting.delete(key);
      run();
    }
    return known;
  }
  let run = (): void => {};
  const pending = new Promise<Preview | null>((resolve) => {
    run = () => {
      loading += 1;
      void read(url).then((preview) => {
        loading -= 1;
        resolve(preview);
        pump();
      });
    };
  });
  cache.set(key, pending);
  if (urgent) run();
  else {
    waiting.set(key, run);
    pump();
  }
  return pending;
}

function place(anchor: HTMLAnchorElement): void {
  if (!box) return;
  const link = anchor.getBoundingClientRect();
  const gap = 6;
  const left = Math.min(
    Math.max(8, link.left),
    window.innerWidth - box.offsetWidth - 8,
  );
  const below = link.bottom + gap;
  const top =
    below + box.offsetHeight > window.innerHeight - 8 &&
    link.top - gap - box.offsetHeight > 8
      ? link.top - gap - box.offsetHeight
      : below;
  box.style.left = `${Math.max(8, left)}px`;
  box.style.top = `${top}px`;
  box.style.transformOrigin = `${link.left - Math.max(8, left)}px ${top < link.top ? "100%" : "0"}`;
}

function render(anchor: HTMLAnchorElement, preview: Preview): void {
  box ??= Object.assign(document.createElement("div"), {
    className: "link-peek",
  });
  box.setAttribute("aria-hidden", "true");
  if (!box.isConnected) document.body.append(box);
  const parts: HTMLElement[] = [];
  if (preview.image) {
    const image = document.createElement("img");
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    image.onload = () => {
      // A strip or a sliver says nothing at this size.
      const ratio = image.naturalHeight / Math.max(1, image.naturalWidth);
      if (ratio < 0.2 || ratio > 3) image.remove();
      place(anchor);
    };
    image.onerror = () => {
      image.remove();
      place(anchor);
    };
    image.src = preview.image;
    parts.push(image);
  }
  const add = (tag: string, text: string | undefined): void => {
    if (!text) return;
    const element = document.createElement(tag);
    element.textContent = text;
    parts.push(element);
  };
  if (preview.title) {
    const title = document.createElement("b");
    if (!preview.image && preview.icon) {
      const logo = document.createElement("img");
      logo.alt = "";
      logo.className = preview.icon.classes;
      logo.src = preview.icon.src;
      title.append(logo);
    }
    title.append(preview.title);
    parts.push(title);
  }
  add("p", preview.description);
  add("small", preview.source);
  box.replaceChildren(...parts);
  // Moving straight on from another preview skips the entrance.
  box.toggleAttribute("data-instant", performance.now() - closedAt < 300);
  box.hidden = false;
  place(anchor);
}

function hide(): void {
  window.clearTimeout(timer);
  delete current?.dataset.peekLoading;
  current = null;
  if (box && !box.hidden) {
    box.hidden = true;
    closedAt = performance.now();
  }
}

function start(anchor: HTMLAnchorElement): void {
  if (anchor === current) return;
  hide();
  const url = target(anchor);
  if (!url) return;
  current = anchor;
  // Loading starts at once; the box waits a moment so passing over a link
  // does not flash it.
  const pending = load(url, true);
  timer = window.setTimeout(() => {
    // A progress cursor while the preview is still on its way.
    anchor.dataset.peekLoading = "";
    void pending.then((preview) => {
      delete anchor.dataset.peekLoading;
      if (current !== anchor || !preview) return;
      if (!preview.title && !preview.description && !preview.image) return;
      render(anchor, preview);
    });
  }, DWELL_MS);
}

const anchorOf = (node: EventTarget | null): HTMLAnchorElement | null =>
  node instanceof Element ? node.closest("a[href]") : null;

/** Start loading the previews of links on screen near the pointer. */
function watchNearby(): void {
  const onScreen = new Map<HTMLAnchorElement, URL>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!(entry.target instanceof HTMLAnchorElement)) continue;
        const url = target(entry.target);
        if (entry.isIntersecting && url) onScreen.set(entry.target, url);
        else onScreen.delete(entry.target);
      }
    },
    { rootMargin: "100px" },
  );
  for (const anchor of document.querySelectorAll("a[href]")) {
    observer.observe(anchor);
  }
  let checked = 0;
  document.addEventListener(
    "pointermove",
    (event) => {
      if (event.timeStamp - checked < 80) return;
      checked = event.timeStamp;
      for (const [anchor, url] of onScreen) {
        const box = anchor.getBoundingClientRect();
        const dx = Math.max(
          box.left - event.clientX,
          0,
          event.clientX - box.right,
        );
        const dy = Math.max(
          box.top - event.clientY,
          0,
          event.clientY - box.bottom,
        );
        if (dx * dx + dy * dy < NEAR_PX * NEAR_PX) void load(url);
      }
    },
    { passive: true },
  );
}

if (window.matchMedia("(hover: hover)").matches) {
  watchNearby();
  document.addEventListener("pointerover", (event) => {
    const anchor = anchorOf(event.target);
    if (anchor) start(anchor);
  });
  document.addEventListener("pointerout", (event) => {
    const anchor = anchorOf(event.target);
    if (
      anchor &&
      anchor === current &&
      !anchor.contains(anchorOf(event.relatedTarget))
    ) {
      hide();
    }
  });
}
document.addEventListener("focusin", (event) => {
  // Keyboard focus only: a tap focuses the link it is about to follow.
  const anchor = anchorOf(event.target);
  if (anchor?.matches(":focus-visible")) start(anchor);
  else hide();
});
document.addEventListener("focusout", hide);
document.addEventListener("click", hide);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hide();
});
window.addEventListener("scroll", hide, { passive: true });
