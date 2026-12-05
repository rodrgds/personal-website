// The command menu (src/components/common/CommandMenu.astro): Cmd+K or
// Ctrl+K anywhere, "/" outside a text field, or the header's shortcut
// (a "menu" button on touch screens) opens a search over the site, with
// the theme choices at the end. The index (/api/search-index.json) loads on first open, or earlier
// when the pointer or focus reaches the header's "search" link. Results are
// links, so Enter clicks the active one: same-site pages open in this tab
// (with the usual view transition), other sites in a new one.
import { icon } from "./icons";
import { isJsonObject, isJsonString, type JsonValue } from "./json";
import {
  currentTheme,
  darkSourceMedia,
  onThemeChange,
  setTheme,
  type Theme,
} from "./theme";

const GROUPS = ["Pages", "CV", "Writing", "Uses", "Faves", "Links", "Theme"];

// The theme choices sit at the end of the menu (and match "theme", "dark",
// …). They are options like the rest, with a #theme- address that the menu
// handles in place, staying open so the change shows.
const THEMES = [
  ["system", "Match the system"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const satisfies ReadonlyArray<readonly [Theme, string]>;
const THEME_LINK = "#theme-";

function themeEntries(): SearchEntry[] {
  const now = currentTheme();
  return THEMES.map(([theme, title]) => ({
    group: "Theme",
    title,
    meta: theme === now ? "on" : undefined,
    keywords: "theme appearance mode colour color light dark night",
    url: `${THEME_LINK}${theme}`,
  }));
}

function themeOf(href: string): Theme | undefined {
  const theme = href.slice(href.indexOf(THEME_LINK) + THEME_LINK.length);
  return THEMES.find(([each]) => each === theme)?.[0];
}

export interface SearchEntry {
  group: string;
  title: string;
  /** The second line: a CV entry's company, a post's description. */
  subtitle?: string;
  /** Shown on the right and searched: a CV entry's kind and year. */
  meta?: string;
  /** Searched but not shown: a post's tags. */
  keywords?: string;
  url: string;
  logo?: string;
  logoDark?: string;
  logoClasses?: string;
}

/** Characters of each field that a query matched, for highlighting. */
interface Hit {
  entry: SearchEntry;
  score: number;
  marks: Map<keyof SearchEntry, Set<number>>;
}

const SEARCHED = [
  ["title", 1],
  ["subtitle", 0.55],
  ["meta", 0.5],
  ["keywords", 0.4],
] as const;
const PER_GROUP = 6;
const RECENT = 3;

// --------------------------------------------------------------------------
// Matching

/** Lower case without accents, one character per character of `text`, so
 * positions found in it are positions in `text`. */
function fold(text: string): string {
  let folded = "";
  for (const char of text) {
    const base = char.normalize("NFD").charAt(0).toLowerCase();
    const lower = char.toLowerCase();
    folded +=
      base.length === char.length
        ? base
        : lower.length === char.length
          ? lower
          : char;
  }
  return folded;
}

function isWordStart(text: string, index: number): boolean {
  return index === 0 || /[\s\-_/.,:(&+]/.test(text.charAt(index - 1));
}

interface TextMatch {
  score: number;
  positions: number[];
}

/** The best place `needle` appears in `text`: as a run of characters, else
 * as letters in order that mostly sit together or start words. */
function matchText(text: string, needle: string): TextMatch | null {
  const folded = fold(text);
  let best: TextMatch | null = null;
  for (
    let at = folded.indexOf(needle);
    at !== -1;
    at = folded.indexOf(needle, at + 1)
  ) {
    const score =
      100 +
      (isWordStart(folded, at) ? 30 : 0) +
      (at === 0 ? 20 : 0) +
      (folded.length === needle.length ? 40 : 0) -
      Math.min(at, 30) * 0.5;
    if (!best || score > best.score) {
      best = {
        score,
        positions: Array.from({ length: needle.length }, (_, i) => at + i),
      };
    }
  }
  if (best || needle.length < 3) return best;
  // Letters in order, tried from each place the first one appears.
  for (
    let start = folded.indexOf(needle.charAt(0));
    start !== -1;
    start = folded.indexOf(needle.charAt(0), start + 1)
  ) {
    const positions = [start];
    let score = isWordStart(folded, start) ? 10 : 0;
    let together = 0;
    let at = start;
    for (const char of needle.slice(1)) {
      const next = folded.indexOf(char, at + 1);
      if (next === -1) return best;
      if (next === at + 1) {
        score += 6;
        together += 1;
      } else if (isWordStart(folded, next)) {
        score += 8;
        together += 1;
      } else {
        score -= Math.min(next - at, 10);
      }
      positions.push(next);
      at = next;
    }
    // Scattered letters match too much; most must sit together.
    if (together * 2 < needle.length - 1) continue;
    if (at - start > needle.length + 3) continue;
    const total = 40 + score;
    if (!best || total > best.score) best = { score: total, positions };
  }
  return best;
}

/** How well an entry matches every word of the query, or null. */
function scoreEntry(entry: SearchEntry, words: string[]): Hit | null {
  const hit: Hit = { entry, score: 0, marks: new Map() };
  for (const word of words) {
    let bestScore = 0;
    let bestField: keyof SearchEntry | undefined;
    let bestPositions: number[] = [];
    for (const [field, weight] of SEARCHED) {
      const text = entry[field];
      const found = text ? matchText(text, word) : null;
      if (found && found.score * weight > bestScore) {
        bestScore = found.score * weight;
        bestField = field;
        bestPositions = found.positions;
      }
    }
    if (!bestField) return null;
    hit.score += bestScore;
    const marked = hit.marks.get(bestField) ?? new Set<number>();
    for (const position of bestPositions) marked.add(position);
    hit.marks.set(bestField, marked);
  }
  return hit;
}

interface ResultGroup {
  name: string;
  hits: Hit[];
}

function search(entries: SearchEntry[], query: string): ResultGroup[] {
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    // The pages, then the newest posts and CV entries.
    const recent = (group: string, count: number): ResultGroup => ({
      name: group,
      hits: entries
        .filter((entry) => entry.group === group)
        .slice(0, count)
        .map((entry) => ({ entry, score: 0, marks: new Map() })),
    });
    return [
      recent("Pages", Infinity),
      recent("Writing", RECENT),
      recent("CV", RECENT),
      recent("Theme", Infinity),
    ];
  }
  const groups = new Map<string, Hit[]>();
  for (const entry of entries) {
    const hit = scoreEntry(entry, words);
    if (!hit) continue;
    const hits = groups.get(entry.group) ?? [];
    hits.push(hit);
    groups.set(entry.group, hits);
  }
  return [...groups]
    .map(([name, hits]) => ({
      name,
      hits: hits.sort((a, b) => b.score - a.score).slice(0, PER_GROUP),
    }))
    .sort(
      (a, b) =>
        (b.hits[0]?.score ?? 0) - (a.hits[0]?.score ?? 0) ||
        GROUPS.indexOf(a.name) - GROUPS.indexOf(b.name),
    );
}

// --------------------------------------------------------------------------
// The index

function optionalText(value: JsonValue): string | undefined {
  return isJsonString(value) ? value : undefined;
}

function toEntries(value: JsonValue | null): SearchEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row): SearchEntry[] => {
    if (!isJsonObject(row)) return [];
    const { group, title, url } = row;
    if (!isJsonString(group) || !isJsonString(title) || !isJsonString(url)) {
      return [];
    }
    return [
      {
        group,
        title,
        url,
        subtitle: optionalText(row.subtitle),
        meta: optionalText(row.meta),
        keywords: optionalText(row.keywords),
        logo: optionalText(row.logo),
        logoDark: optionalText(row.logoDark),
        logoClasses: optionalText(row.logoClasses),
      },
    ];
  });
}

let index: Promise<SearchEntry[]> | undefined;

function loadIndex(): Promise<SearchEntry[]> {
  index ??= fetch(`/api/search-index.json?v=${__BUILD__}`)
    .then(async (response) => {
      if (!response.ok) throw new Error(`search index: ${response.status}`);
      return toEntries(await response.json());
    })
    .catch((error: Error) => {
      // Try again on the next open.
      index = undefined;
      throw error;
    });
  return index;
}

// --------------------------------------------------------------------------
// The menu

const dialog = document.querySelector<HTMLDialogElement>("dialog.cmdk");
const input = dialog?.querySelector<HTMLInputElement>("input");
const list = dialog?.querySelector<HTMLElement>("[role=listbox]");
const status = dialog?.querySelector<HTMLElement>(".cmdk-status");

if (dialog && input && list && status) {
  let entries: SearchEntry[] | undefined;
  let options: HTMLAnchorElement[] = [];
  let active = -1;
  let returnFocus: HTMLElement | null = null;

  const opensElsewhere = (url: URL): boolean =>
    url.origin !== window.location.origin || /\.(pdf|xml)$/.test(url.pathname);

  /** `text` with the matched characters in <mark>. */
  const highlighted = (
    text: string,
    marks: Set<number> | undefined,
  ): DocumentFragment => {
    const fragment = document.createDocumentFragment();
    let run = "";
    let runMarked = false;
    const flush = (): void => {
      if (!run) return;
      if (runMarked) {
        const mark = document.createElement("mark");
        mark.textContent = run;
        fragment.append(mark);
      } else {
        fragment.append(run);
      }
      run = "";
    };
    for (let i = 0; i < text.length; i++) {
      const marked = marks?.has(i) ?? false;
      if (marked !== runMarked) {
        flush();
        runMarked = marked;
      }
      run += text.charAt(i);
    }
    flush();
    return fragment;
  };

  const logoOf = (entry: SearchEntry): HTMLElement => {
    const slot = document.createElement("span");
    slot.className = "cmdk-logo";
    slot.setAttribute("aria-hidden", "true");
    if (!entry.logo) return slot;
    const img = document.createElement("img");
    img.src = entry.logo;
    img.alt = "";
    img.width = 20;
    img.height = 20;
    img.decoding = "async";
    img.className = entry.logoClasses ?? "logo";
    if (entry.logoDark) {
      const picture = document.createElement("picture");
      const source = document.createElement("source");
      source.media = darkSourceMedia();
      source.dataset.dark = "";
      source.srcset = entry.logoDark;
      picture.append(source, img);
      slot.append(picture);
    } else {
      slot.append(img);
    }
    return slot;
  };

  const optionFor = (
    hit: Hit,
    id: number,
    slotted: boolean,
  ): HTMLAnchorElement => {
    const { entry, marks } = hit;
    const option = document.createElement("a");
    option.id = `cmdk-option-${id}`;
    option.href = entry.url;
    option.tabIndex = -1;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    if (opensElsewhere(new URL(option.href))) {
      option.target = "_blank";
      option.rel = "noopener";
    }
    if (slotted) option.append(logoOf(entry));
    const text = document.createElement("span");
    text.className = "cmdk-text";
    const title = document.createElement("span");
    title.className = "cmdk-title";
    title.append(highlighted(entry.title, marks.get("title")));
    text.append(title);
    if (entry.subtitle) {
      const subtitle = document.createElement("span");
      subtitle.className = "cmdk-subtitle";
      subtitle.append(highlighted(entry.subtitle, marks.get("subtitle")));
      text.append(subtitle);
    }
    option.append(text);
    if (entry.meta) {
      const meta = document.createElement("span");
      meta.className = "cmdk-meta";
      meta.append(highlighted(entry.meta, marks.get("meta")));
      option.append(meta);
    }
    if (option.target) {
      const arrow = document.createElement("span");
      arrow.className = "cmdk-out";
      arrow.append(icon("arrow-up-right"));
      arrow.setAttribute("aria-hidden", "true");
      option.append(arrow);
    }
    return option;
  };

  const setActive = (next: number, scroll: boolean): void => {
    options[active]?.setAttribute("aria-selected", "false");
    active = next;
    const option = options[active];
    if (!option) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    option.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", option.id);
    if (scroll) option.scrollIntoView({ block: "nearest" });
  };

  const render = (): void => {
    if (!entries) return;
    const groups = search([...entries, ...themeEntries()], input.value).filter(
      (group) => group.hits.length > 0,
    );
    options = [];
    const nodes = groups.map((group, groupIndex) => {
      const box = document.createElement("div");
      box.setAttribute("role", "group");
      box.setAttribute("aria-labelledby", `cmdk-group-${groupIndex}`);
      const heading = document.createElement("div");
      heading.className = "cmdk-heading";
      heading.id = `cmdk-group-${groupIndex}`;
      heading.textContent = group.name;
      box.append(heading);
      // Groups with logos keep a slot for each row, so titles line up.
      const slotted = group.hits.some((hit) => hit.entry.logo);
      for (const hit of group.hits) {
        const option = optionFor(hit, options.length, slotted);
        options.push(option);
        box.append(option);
      }
      return box;
    });
    list.replaceChildren(...nodes);
    list.scrollTop = 0;
    status.textContent =
      options.length === 0 ? `Nothing found for “${input.value.trim()}”.` : "";
    setActive(options.length > 0 ? 0 : -1, false);
  };

  const open = (): void => {
    if (dialog.open) return;
    returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    input.value = "";
    dialog.showModal();
    input.focus();
    if (entries) {
      render();
      return;
    }
    list.replaceChildren();
    status.textContent = "Loading…";
    loadIndex()
      .then((loaded) => {
        entries = loaded;
        render();
      })
      .catch((error: Error) => {
        console.warn("[cmdk]", error);
        status.textContent = "Search is unavailable right now.";
      });
  };

  dialog.addEventListener("close", () => {
    // The page under the menu may have moved on (a same-page link).
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  });

  input.addEventListener("input", render);

  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const last = options.length - 1;
    let next: number | undefined;
    if (event.key === "ArrowDown" || (event.ctrlKey && event.key === "n")) {
      next = active >= last ? 0 : active + 1;
    } else if (
      event.key === "ArrowUp" ||
      (event.ctrlKey && event.key === "p")
    ) {
      next = active <= 0 ? last : active - 1;
    } else if (event.key === "Home" && event.ctrlKey) {
      next = 0;
    } else if (event.key === "End" && event.ctrlKey) {
      next = last;
    } else if (event.key === "Enter") {
      event.preventDefault();
      options[active]?.click();
      return;
    }
    if (next === undefined || options.length === 0) return;
    event.preventDefault();
    setActive(next, true);
  });

  // The pointer picks a row as it moves, not as rows scroll under it.
  list.addEventListener("pointermove", (event) => {
    const option =
      event.target instanceof Element
        ? event.target.closest("[role=option]")
        : null;
    const at =
      option instanceof HTMLAnchorElement ? options.indexOf(option) : -1;
    if (at !== -1 && at !== active) setActive(at, false);
  });

  list.addEventListener("click", (event) => {
    const option =
      event.target instanceof Element ? event.target.closest("a") : null;
    const theme = themeOf(option?.getAttribute("href") ?? "");
    if (option && theme) {
      event.preventDefault();
      setTheme(theme);
      return;
    }
    // A modified click opens a tab in the background; keep the menu.
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    dialog.close();
  });

  // The theme options show which is on once the page has changed.
  onThemeChange(() => {
    if (!dialog.open) return;
    const at = active;
    const scrolled = list.scrollTop;
    render();
    list.scrollTop = scrolled;
    setActive(Math.min(at, options.length - 1), false);
  });

  // A click on the backdrop closes the menu.
  dialog.addEventListener("pointerdown", (event) => {
    if (event.target === dialog) dialog.close();
  });

  // Back from the next page through the back/forward cache: closed.
  window.addEventListener("pageshow", () => {
    if (dialog.open) dialog.close();
  });

  for (const trigger of document.querySelectorAll("[data-cmdk-open]")) {
    trigger.addEventListener("click", open);
    trigger.addEventListener(
      "pointerenter",
      () => void loadIndex().catch(() => {}),
    );
    trigger.addEventListener("focus", () => void loadIndex().catch(() => {}));
  }

  // Ctrl on other systems; the hint is only on screens with a mouse.
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) {
    for (const hint of document.querySelectorAll(".cmdk-key")) {
      hint.textContent = "Ctrl K";
    }
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const modified = event.metaKey || event.ctrlKey;
    const shortcut =
      (modified &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k") ||
      (event.key === "/" && !modified && !event.altKey);
    if (!shortcut) return;
    if (dialog.open) {
      if (modified) {
        event.preventDefault();
        dialog.close();
      }
      return;
    }
    // Another dialog (the lightbox) keeps the keyboard.
    if (document.querySelector("dialog[open]")) return;
    const focused = event.target;
    if (
      event.key === "/" &&
      focused instanceof HTMLElement &&
      (focused.isContentEditable ||
        focused.closest("input, textarea, select, [role=slider]"))
    ) {
      return;
    }
    event.preventDefault();
    open();
  });
}
