// Reading view: the same drawing as Live Preview, for site notes only.
// Galleries are redrawn from their Markdown with the site's renderer.

import {
  MarkdownRenderChild,
  type MarkdownPostProcessorContext,
} from "obsidian";

import { splitWikiLink } from "../../src/lib/vault/conventions";
import { isSitePath } from "./check";
import { findGalleries, parseGallery } from "./gallery";
import type { AgeTicker } from "./ages";
import { ageElement, logoElement, sceneElement, type Vault } from "./render";
import { galleryWidget } from "./widget";

function replaceGalleries(
  el: HTMLElement,
  ctx: MarkdownPostProcessorContext,
  vault: Vault,
): boolean {
  const info = ctx.getSectionInfo(el);
  if (!info) return false;
  const lines = info.text.split("\n").slice(info.lineStart, info.lineEnd + 1);
  const blocks = findGalleries(lines);
  const block = blocks[0];
  if (
    blocks.length !== 1 ||
    !block ||
    block.from !== 0 ||
    block.to !== lines.length - 1
  )
    return false;
  el.empty();
  el.append(
    galleryWidget(parseGallery(lines, block.callout), vault, undefined),
  );
  return true;
}

function replaceLogos(el: HTMLElement, vault: Vault): void {
  for (const embed of el.querySelectorAll<HTMLElement>(".internal-embed")) {
    const src = embed.getAttribute("src") ?? "";
    const alt = embed.getAttribute("alt") ?? "";
    const { target, options } = splitWikiLink(`${src}|${alt}`);
    if (options.includes("logo")) embed.replaceWith(logoElement(target, vault));
  }
}

/** Keeps a section's counters ticking while the section lives. */
class AgeChild extends MarkdownRenderChild {
  constructor(
    el: HTMLElement,
    private readonly ages: AgeTicker,
    private readonly counters: HTMLElement[],
  ) {
    super(el);
  }
  onload(): void {
    for (const counter of this.counters) this.ages.track(counter);
  }
  onunload(): void {
    for (const counter of this.counters) this.ages.untrack(counter);
  }
}

/** Replace `{age}` in the section's text; the counters made. */
function replaceAges(el: HTMLElement): HTMLElement[] {
  const counters: HTMLElement[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const found: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (
      node instanceof Text &&
      node.data.includes("{age}") &&
      !node.parentElement?.closest("code, pre")
    ) {
      found.push(node);
    }
  }
  for (const node of found) {
    const parts = node.data.split("{age}");
    const out: (string | HTMLElement)[] = [];
    parts.forEach((part, index) => {
      if (index > 0) {
        const counter = ageElement();
        counters.push(counter);
        out.push(counter);
      }
      if (part) out.push(part);
    });
    node.replaceWith(...out);
  }
  return counters;
}

function markScenes(el: HTMLElement): void {
  for (const link of el.querySelectorAll("a")) {
    const title =
      link.getAttribute("title") ?? link.getAttribute("aria-label") ?? "";
    const scene = /^scene:([\w-]+)$/.exec(title)?.[1];
    if (scene) link.after(sceneElement(scene));
  }
}

export function readingProcessor(vault: Vault, ages: AgeTicker) {
  return (el: HTMLElement, ctx: MarkdownPostProcessorContext): void => {
    if (!isSitePath(ctx.sourcePath)) return;
    // Lets styles.css size any `|logo` embed Obsidian draws after this.
    el.addClass("rgo-site-note");
    if (replaceGalleries(el, ctx, vault)) return;
    replaceLogos(el, vault);
    const info = ctx.getSectionInfo(el);
    // A section that escapes `\{age}` keeps every one as text.
    if (
      !info?.text
        .split("\n")
        .slice(info.lineStart, info.lineEnd + 1)
        .join("\n")
        .includes("\\{age}")
    ) {
      const counters = replaceAges(el);
      if (counters.length) ctx.addChild(new AgeChild(el, ages, counters));
    }
    markScenes(el);
  };
}
