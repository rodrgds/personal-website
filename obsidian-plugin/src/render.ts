// Drawing the site's conventions in a note, with the site's own renderer
// (src/lib/vault/markdown.ts) so galleries are the same markup rgo.pt
// serves; pictures then point at the vault's files instead of /media/<id>.

import { HOVER_SCENES, isHoverScene } from "../../cms/src/scenes";
import { youtubeId, type VaultContext } from "../../src/lib/vault/conventions";
import { renderVaultHtml } from "../../src/lib/vault/markdown";
import type { MediaFile } from "../../src/lib/vault/schemas";
import { parseItem, type Gallery } from "./gallery";
import type { MediaIndex } from "./media";

/** What drawing needs from the vault. */
export interface Vault {
  media(): MediaIndex;
  /** A loadable URL for a file in site/assets, or undefined if absent. */
  resource(name: string): string | undefined;
}

const BORN = Date.UTC(2006, 11, 2);
const YEAR_MS = 31556952000;

/** The age as rgo.pt counts it on (src/lib/home.ts). */
export function liveAge(now = Date.now()): string {
  return ((now - BORN) / YEAR_MS).toFixed(9);
}

/** Context for the site renderer: files by name from media.json. */
function contextOf(vault: Vault, warnings: string[]): VaultContext {
  const media = vault.media();
  return {
    media(target) {
      const file = media.get(target);
      if (!file) return undefined;
      return {
        id: String(file.id),
        alt: file.alt ?? "",
        logo: media.logo(file),
      };
    },
    note: () => undefined,
    isScene: isHoverScene,
    warn: (message) => warnings.push(message),
  };
}

/** Parse trusted builder HTML without running anything, then drop what
 * should never be in it anyway. */
function fragmentOf(html: string): DocumentFragment {
  const doc = new DOMParser().parseFromString(
    `<body>${html}</body>`,
    "text/html",
  );
  doc
    .querySelectorAll("script, iframe, object, embed, style, link")
    .forEach((el) => el.remove());
  for (const el of doc.body.querySelectorAll("*")) {
    for (const attribute of Array.from(el.attributes)) {
      if (/^on/i.test(attribute.name)) el.removeAttribute(attribute.name);
    }
  }
  const out = document.createDocumentFragment();
  for (const node of Array.from(doc.body.childNodes))
    out.append(document.importNode(node, true));
  return out;
}

/** Point `/media/<id>` pictures at the vault's files. */
function localise(root: ParentNode, vault: Vault): void {
  const media = vault.media();
  for (const img of root.querySelectorAll("img")) {
    const id = /^\/media\/(\d+)/.exec(img.getAttribute("src") ?? "")?.[1];
    if (!id) continue;
    const file = media.byId.get(Number(id));
    const url = file ? vault.resource(file.file) : undefined;
    if (url) img.setAttribute("src", url);
    else img.classList.add("rgo-missing");
  }
}

/** One gallery item as the site draws it: a `<figure>`, or a placeholder
 * tile saying why it would not show. */
function itemFigure(line: string, vault: Vault): HTMLElement {
  const warnings: string[] = [];
  const { html } = renderVaultHtml(
    `> [!gallery]\n> ${line}`,
    contextOf(vault, warnings),
  );
  const figure = fragmentOf(html).querySelector("figure");
  if (figure instanceof HTMLElement) {
    localise(figure, vault);
    return figure;
  }
  const missing = createEl("figure", { cls: "rgo-tile-missing" });
  missing.createDiv({
    cls: "rgo-tile-missing-box",
    text: warnings[0] ?? "Not a picture or video: the site skips this line",
  });
  missing.createEl("figcaption", { text: line });
  return missing;
}

/** A gallery as the site draws it: the wrapping grid or the sideways row,
 * one figure per item line (in order, missing ones included). */
export function galleryElement(gallery: Gallery, vault: Vault): HTMLElement {
  const root = createDiv({
    cls: gallery.row ? "gallery gallery--row" : "gallery",
  });
  if (gallery.label) {
    root.createEl("p", {
      cls: "gallery-label",
      text: gallery.label.replace(/:\s*$/, ""),
    });
  }
  const holder = gallery.row
    ? root
        .createDiv({ cls: "gallery-strip" })
        .createDiv({ cls: "gallery-track" })
    : root;
  for (const index of gallery.itemLines) {
    const line = gallery.lines[index] ?? "";
    const figure = itemFigure(line, vault);
    const item = parseItem(line);
    if (item.kind === "video") playInPlace(figure, item.url);
    holder.append(figure);
  }
  return root;
}

/** A video tile plays here, in a privacy-enhanced YouTube frame, instead of
 * leaving the note. */
function playInPlace(figure: HTMLElement, url: string): void {
  const link = figure.querySelector("a.video");
  const id = youtubeId(url);
  if (!(link instanceof HTMLElement) || !id) return;
  link.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const frame = createEl("iframe", {
      cls: "rgo-video-frame",
      attr: {
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`,
        allow: "autoplay; encrypted-media; picture-in-picture",
        allowfullscreen: "true",
      },
    });
    link.replaceWith(frame);
  });
}

/** An inline logo as the site draws it, at text height, with its dark
 * variant shown under Obsidian's dark theme. */
export function logoElement(target: string, vault: Vault): HTMLElement {
  const media = vault.media();
  const file = media.get(target);
  const span = createSpan({ cls: "rgo-site rgo-logo" });
  if (!file) {
    span.addClass("rgo-logo-missing");
    span.setAttr("title", `${target} is not in site/assets/media.json`);
    span.setText("?");
    return span;
  }
  const logo = media.logo(file);
  const dark = logo?.dark ? media.byId.get(Number(logo.dark)) : undefined;
  span.append(
    logoImg(file, logo?.classes ?? "logo", vault, dark ? "rgo-light-only" : ""),
  );
  if (dark) span.append(logoImg(dark, "logo", vault, "rgo-dark-only"));
  span.setAttr("aria-label", file.alt || file.file);
  return span;
}

function logoImg(
  file: MediaFile,
  classes: string,
  vault: Vault,
  extra: string,
): HTMLElement {
  const img = createEl("img", {
    attr: { src: vault.resource(file.file) ?? "", alt: "" },
  });
  img.className = `${classes} ${extra}`.trim();
  return img;
}

/** `{age}`, counting on like the home page does. */
export function ageElement(): HTMLElement {
  return createSpan({
    cls: "rgo-site rgo-age",
    text: liveAge(),
    attr: { "aria-label": "{age}: your age, counting" },
  });
}

/** Every counter in the window, updated in place. */
export function tickAges(doc: Document): void {
  const text = liveAge();
  doc.querySelectorAll(".rgo-age").forEach((el) => {
    el.textContent = text;
  });
}

/** The quiet note after a link with a hover scene. */
export function sceneElement(name: string): HTMLElement {
  const known = isHoverScene(name);
  return createSpan({
    cls: `rgo-site rgo-scene${known ? "" : " rgo-scene-unknown"}`,
    text: name,
    attr: {
      "aria-label": known
        ? `Hover scene: ${HOVER_SCENES[name]}`
        : `No hover scene named ${name}: the site drops it`,
    },
  });
}

/** An `html-embed` block as a card: never run, only described. */
export function embedCard(
  source: string,
  onPreview: (() => void) | undefined,
): HTMLElement {
  const card = createDiv({ cls: "rgo-site rgo-embed" });
  const head = card.createDiv({ cls: "rgo-embed-head" });
  head.createSpan({ cls: "rgo-embed-title", text: "HTML embed" });
  const facts: string[] = [];
  const lines = source.split("\n").filter((line) => line.trim()).length;
  facts.push(`${lines} line${lines === 1 ? "" : "s"}`);
  if (/<script\b/i.test(source)) facts.push("script");
  if (/<style\b|style=/i.test(source)) facts.push("styles");
  if (/^\s*<\/\w+>\s*$/.test(source.trim())) facts.push("closes an element");
  else if (
    /^\s*<(\w+)[^>]*>\s*$/.test(source.trim()) &&
    !/\/>\s*$/.test(source.trim())
  ) {
    facts.push("opens an element");
  }
  head.createSpan({ cls: "rgo-embed-facts", text: facts.join(" · ") });
  if (onPreview) {
    const button = head.createEl("button", {
      cls: "rgo-embed-preview",
      text: "Preview on site",
    });
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onPreview();
    });
  }
  card.createEl("pre", { cls: "rgo-embed-code" }).createEl("code", {
    text: source.length > 600 ? `${source.slice(0, 600)}…` : source,
  });
  card.createDiv({
    cls: "rgo-embed-note",
    text: "Not run in Obsidian. rgo.pt puts it in the page as written.",
  });
  return card;
}
