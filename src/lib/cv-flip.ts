// CV entry pages page through the entries in place: the arrow keys, the
// side arrows and the newer/older links under the entry (and swipes,
// src/lib/cv-swipe.ts) swap in the neighbouring entry's column, read from
// its own page, and push its address. Back and forward swap the same way.
// Anything that cannot be read falls back to an ordinary page load.
//
// After a swap, "page:swap" goes out on document (admin pencils) and
// "notes:show" draws any hand-drawn marks in the new column. Umami counts
// the new address on its own: it watches history.pushState.

export type Side = "newer" | "older";

/** What a swap leaves in the head, as the arriving page has it. */
const HEAD = [
  'meta[name="description"]',
  'link[rel="canonical"]',
  'meta[name="edit"]',
  'meta[name="preview-icon"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[property="og:image"]',
];

const docs = new Map<string, Promise<Document | null>>();
const ready = new Map<string, Document>();
/** Where each entry was scrolled to when left, for back and forward. */
const scrolls = new Map<string, number>();
let shown = window.location.pathname;
let transition: ViewTransition | null = null;
let queue: Promise<void> = Promise.resolve();
let queued = 0;
let beforeStep = (): void => {};

function pathOf(href: string): string {
  return new URL(href, window.location.href).pathname;
}

function isEntry(path: string): boolean {
  return /^\/cv\/[^/]+$/.test(path);
}

export function neighbour(side: Side): string | undefined {
  return document.querySelector<HTMLAnchorElement>(`a.side.${side}`)?.href;
}

/** The entry page at `href`, fetched and parsed once (prefetched by the
 * speculation rules, so usually from the cache). */
export function entryDoc(href: string): Promise<Document | null> {
  const path = pathOf(href);
  const cached = docs.get(path);
  if (cached) return cached;
  const loaded = fetch(path)
    .then((response) => (response.ok ? response.text() : ""))
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      if (!doc.querySelector("main")) throw new Error(`No entry at ${path}`);
      ready.set(path, doc);
      return doc;
    })
    .catch(() => {
      // A later try fetches again.
      docs.delete(path);
      return null;
    });
  docs.set(path, loaded);
  return loaded;
}

/** The entry page at `href` if it has already been read. */
export function readyDoc(href: string): Document | undefined {
  return ready.get(pathOf(href));
}

/** Whether a key, click or history step is still on its way. */
export function busy(): boolean {
  return queued > 0;
}

/** Ends a running slide at once; its swap still happens. */
export function skipTransition(): void {
  transition?.skipTransition();
}

/** Runs before each key, click or history step: a swipe still settling
 * lands first. */
export function onBeforeStep(run: () => void): void {
  beforeStep = run;
}

interface SwapOptions {
  /** The column to put in, already built (a swipe's panel). */
  main?: HTMLElement;
  push: boolean;
  /** Where on screen the column's first line should end up; otherwise
   * the page scrolls to `scrollY`. */
  firstAt?: number;
  scrollY?: number;
}

/** Puts the entry `doc` (at `href`) in place of the one shown. */
export function swap(doc: Document, href: string, options: SwapOptions): void {
  const current = document.querySelector("main:not([inert])");
  const source = doc.querySelector("main");
  if (!current || !source) return;
  scrolls.set(shown, window.scrollY);
  // Entrances play only where a visit lands (BaseHead.astro).
  document.documentElement.classList.remove("landing");
  const next = options.main ?? document.importNode(source, true);
  current.replaceWith(next);

  for (const link of document.querySelectorAll("a.side")) link.remove();
  next.after(
    ...[...doc.querySelectorAll("a.side")].map((link) =>
      document.importNode(link, true),
    ),
  );

  document.title = doc.title;
  for (const selector of HEAD) {
    const old = document.head.querySelector(selector);
    const fresh = doc.head.querySelector(selector);
    const copy = fresh ? document.importNode(fresh, true) : null;
    if (old && copy) old.replaceWith(copy);
    else if (old) old.remove();
    else if (copy) document.head.append(copy);
  }

  // The neighbours' prefetch rules, as a new script: rules are read when
  // the script is added.
  const rules = doc.body.querySelector('script[type="speculationrules"]');
  document.body
    .querySelector(':scope > script[type="speculationrules"]')
    ?.remove();
  if (rules) {
    const script = document.createElement("script");
    script.type = "speculationrules";
    script.textContent = rules.textContent;
    document.body.append(script);
  }

  shown = pathOf(href);
  if (options.push) {
    // Back and forward between swapped entries keep their own scroll.
    window.history.scrollRestoration = "manual";
    window.history.pushState(null, "", href);
  }
  const first = next.firstElementChild?.getBoundingClientRect().top;
  if (options.firstAt !== undefined && first !== undefined) {
    window.scrollTo(0, window.scrollY + first - options.firstAt);
  } else {
    window.scrollTo(0, options.scrollY ?? 0);
  }

  document.dispatchEvent(new Event("page:swap"));
  document.dispatchEvent(new Event("notes:show"));
  for (const side of ["newer", "older"] satisfies Side[]) {
    const link = neighbour(side);
    if (link) void entryDoc(link);
  }
}

// The slide between entries (BaseHead.astro), or a plain swap where the
// browser has no view transitions. Resolves once the swap is done, not the
// slide, so the next step can cut it short.
function slide(type: string | undefined, update: () => void): Promise<void> {
  if (!type || !("startViewTransition" in document)) {
    update();
    return Promise.resolve();
  }
  let started: ViewTransition;
  try {
    started = document.startViewTransition({ update, types: [type] });
  } catch {
    update();
    return Promise.resolve();
  }
  transition = started;
  // Cut short by the next step: nothing to report.
  started.ready.catch(() => {});
  void started.finished.finally(() => {
    if (transition === started) transition = null;
  });
  return started.updateCallbackDone.catch(() => {});
}

// The entry's logo, decoded before its column goes in, so the title does
// not show without it for a frame. Not worth waiting long for.
function logoReady(doc: Document): Promise<void> {
  const src = doc.querySelector("main h1 img")?.getAttribute("src");
  if (!src) return Promise.resolve();
  const image = new Image();
  image.src = src;
  return Promise.race([
    image.decode().catch(() => {}),
    new Promise<void>((resolve) => window.setTimeout(resolve, 150)),
  ]);
}

interface Step {
  href: string;
  push: boolean;
  type?: string;
  scrollY?: number;
}

// One step at a time: each waits for the one before to have swapped, then
// cuts its slide short, so fast keys never pile up.
function step(target: () => Step | undefined): void {
  beforeStep();
  queued += 1;
  queue = queue
    .then(async () => {
      transition?.skipTransition();
      const next = target();
      if (!next) return;
      const doc = await entryDoc(next.href);
      if (!doc) {
        window.location.assign(next.href);
        return;
      }
      await logoReady(doc);
      await slide(next.type, () =>
        swap(doc, next.href, { push: next.push, scrollY: next.scrollY }),
      );
    })
    .finally(() => {
      queued -= 1;
    });
}

function byLink(side: Side): Step | undefined {
  const href = neighbour(side);
  return href
    ? { href, push: true, type: side === "newer" ? "to-newer" : "to-older" }
    : undefined;
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const side: Side | undefined =
    event.key === "ArrowLeft"
      ? "newer"
      : event.key === "ArrowRight"
        ? "older"
        : undefined;
  // The lightbox uses the arrow keys for its own pictures.
  if (
    !side ||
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
  if (!neighbour(side)) return;
  event.preventDefault();
  step(() => byLink(side));
});

// The side arrows and the links under the entry.
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return;
  }
  const anchor =
    event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>("a[href]")
      : null;
  if (!anchor || anchor.target) return;
  const path = pathOf(anchor.href);
  const sides: Side[] = ["newer", "older"];
  const side = sides.find((each) => {
    const link = neighbour(each);
    return link !== undefined && pathOf(link) === path;
  });
  if (!side) return;
  event.preventDefault();
  step(() => byLink(side));
});

window.addEventListener("popstate", () => {
  const path = window.location.pathname;
  // A link to a heading in the entry moves within it.
  if (path === shown) return;
  if (!isEntry(path)) {
    window.location.reload();
    return;
  }
  const href = window.location.href;
  const sides: Side[] = ["newer", "older"];
  const side = sides.find((each) => {
    const link = neighbour(each);
    return link !== undefined && pathOf(link) === path;
  });
  step(() => ({
    href,
    push: false,
    type: side && (side === "newer" ? "to-newer" : "to-older"),
    scrollY: scrolls.get(path) ?? 0,
  }));
});
