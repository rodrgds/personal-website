// The vault's Markdown conventions (docs/vault-content.md), shared by the
// site and the Obsidian plugin: the syntax extensions (wikilinks, embeds,
// `{age}`), the mdast transform that turns each convention into the site's
// HTML, and the HTML builders the Lexical renderer (src/lib/cms/richtext.ts)
// uses too, so both draw the same markup.
//
// It depends only on the unified/micromark packages: no Astro, no Node.

import type {
  Blockquote,
  Html,
  Link,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Text,
} from "mdast";
import type {
  CompileContext,
  Extension as FromMarkdownExtension,
} from "mdast-util-from-markdown";
import {
  gfmAutolinkLiteralFromMarkdown,
  gfmAutolinkLiteralToMarkdown,
} from "mdast-util-gfm-autolink-literal";
import {
  gfmStrikethroughFromMarkdown,
  gfmStrikethroughToMarkdown,
} from "mdast-util-gfm-strikethrough";
import { gfmTableFromMarkdown, gfmTableToMarkdown } from "mdast-util-gfm-table";
import { mathFromMarkdown, mathToMarkdown } from "mdast-util-math";
import type { Options as ToMarkdownExtension } from "mdast-util-to-markdown";
import { toString } from "mdast-util-to-string";
import { gfmAutolinkLiteral } from "micromark-extension-gfm-autolink-literal";
import { gfmStrikethrough } from "micromark-extension-gfm-strikethrough";
import { gfmTable } from "micromark-extension-gfm-table";
import { math } from "micromark-extension-math";
import { markdownLineEnding } from "micromark-util-character";
import type { Processor } from "unified";
import type {} from "remark-parse";
import type {} from "remark-stringify";
import type {
  Code,
  Construct,
  Effects,
  Extension as MicromarkExtension,
  State,
  TokenizeContext,
} from "micromark-util-types";

// --------------------------------------------------------------------------
// Node types

/** `[[target|alias]]`, or with `embed` `![[file|options]]`. */
export interface WikiLink {
  type: "wikiLink";
  /** Everything between the brackets, as written. */
  value: string;
  embed: boolean;
}

/** `{age}`: Rodrigo's age, counted on in the browser (src/lib/home.ts). */
export interface Age {
  type: "age";
}

declare module "mdast" {
  interface PhrasingContentMap {
    wikiLink: WikiLink;
    age: Age;
  }
  interface RootContentMap {
    wikiLink: WikiLink;
    age: Age;
  }
}

declare module "micromark-util-types" {
  interface TokenTypeMap {
    vaultWikiLink: "vaultWikiLink";
    vaultWikiLinkEmbed: "vaultWikiLinkEmbed";
    vaultWikiLinkMarker: "vaultWikiLinkMarker";
    vaultWikiLinkValue: "vaultWikiLinkValue";
    vaultAge: "vaultAge";
  }
}

export interface WikiLinkParts {
  target: string;
  options: string[];
}

/** A wikilink's target and its `|` options: `![[a.png|large]]` is
 * `{ target: "a.png", options: ["large"] }`. */
export function splitWikiLink(value: string): WikiLinkParts {
  const [target = "", ...options] = value.split("|");
  return { target: target.trim(), options: options.map((item) => item.trim()) };
}

/** The note or file a link target names: its file name without folders,
 * `.md` or a `#heading`. Obsidian resolves links by name the same way. */
export function targetName(target: string): string {
  const path = target.split("#")[0] ?? "";
  const base = path.split("/").pop() ?? "";
  return base.replace(/\.md$/i, "").trim();
}

// --------------------------------------------------------------------------
// Syntax: micromark constructs and their mdast nodes

const BANG = 33;
const LEFT_BRACKET = 91;
const RIGHT_BRACKET = 93;
const LEFT_BRACE = 123;

function tokenizeWikiLink(
  this: TokenizeContext,
  effects: Effects,
  ok: State,
  nok: State,
): State {
  let size = 0;
  const open = (code: Code): State | undefined => {
    if (code !== LEFT_BRACKET) return nok(code);
    effects.enter("vaultWikiLinkMarker");
    effects.consume(code);
    return openSecond;
  };
  const openSecond = (code: Code): State | undefined => {
    if (code !== LEFT_BRACKET) return nok(code);
    effects.consume(code);
    effects.exit("vaultWikiLinkMarker");
    effects.enter("vaultWikiLinkValue");
    return inside;
  };
  const inside = (code: Code): State | undefined => {
    if (code === null || markdownLineEnding(code) || code === LEFT_BRACKET) {
      return nok(code);
    }
    if (code === RIGHT_BRACKET) {
      if (size === 0) return nok(code);
      effects.exit("vaultWikiLinkValue");
      effects.enter("vaultWikiLinkMarker");
      effects.consume(code);
      return close;
    }
    size += 1;
    effects.consume(code);
    return inside;
  };
  const close = (code: Code): State | undefined => {
    if (code !== RIGHT_BRACKET) return nok(code);
    effects.consume(code);
    effects.exit("vaultWikiLinkMarker");
    effects.exit("vaultWikiLink");
    return ok;
  };
  return (code: Code) => {
    effects.enter("vaultWikiLink");
    if (code === BANG) {
      effects.enter("vaultWikiLinkEmbed");
      effects.consume(code);
      effects.exit("vaultWikiLinkEmbed");
      return open;
    }
    return open(code);
  };
}

function tokenizeAge(
  this: TokenizeContext,
  effects: Effects,
  ok: State,
  nok: State,
): State {
  const word = "{age}";
  let at = 0;
  const next = (code: Code): State | undefined => {
    if (code !== word.charCodeAt(at)) return nok(code);
    effects.consume(code);
    at += 1;
    if (at < word.length) return next;
    effects.exit("vaultAge");
    return ok;
  };
  return (code: Code) => {
    effects.enter("vaultAge");
    return next(code);
  };
}

const wikiLinkConstruct: Construct = {
  name: "vaultWikiLink",
  tokenize: tokenizeWikiLink,
  add: "before",
};
const ageConstruct: Construct = { name: "vaultAge", tokenize: tokenizeAge };

/** The micromark side of the vault syntax: wikilinks, embeds and `{age}`. */
export function vaultSyntax(): MicromarkExtension {
  return {
    text: {
      [BANG]: wikiLinkConstruct,
      [LEFT_BRACKET]: wikiLinkConstruct,
      [LEFT_BRACE]: ageConstruct,
    },
  };
}

function current(context: CompileContext): WikiLink | undefined {
  const node = context.stack.at(-1);
  return node && node.type === "wikiLink" ? node : undefined;
}

/** The vault syntax's mdast nodes. */
export function vaultFromMarkdown(): FromMarkdownExtension {
  return {
    enter: {
      vaultWikiLink(token) {
        this.enter({ type: "wikiLink", value: "", embed: false }, token);
      },
      vaultAge(token) {
        this.enter({ type: "age" }, token);
      },
    },
    exit: {
      vaultWikiLinkEmbed() {
        const node = current(this);
        if (node) node.embed = true;
      },
      vaultWikiLinkValue(token) {
        const node = current(this);
        if (node) node.value = this.sliceSerialize(token);
      },
      vaultWikiLink(token) {
        this.exit(token);
      },
      vaultAge(token) {
        this.exit(token);
      },
    },
  };
}

/** Writing the vault syntax back: plain text that would read as a wikilink
 * or `{age}` is escaped. */
export function vaultToMarkdown(): ToMarkdownExtension {
  return {
    unsafe: [
      { character: "[", after: "\\[" },
      { character: "{", after: "age\\}" },
    ],
    handlers: {
      wikiLink: (node: WikiLink) => `${node.embed ? "!" : ""}[[${node.value}]]`,
      age: () => "{age}",
    },
  };
}

/** Every syntax extension a vault note is read with: GFM tables,
 * strikethrough and autolinks, math, and the vault's own. */
export const MICROMARK_EXTENSIONS: MicromarkExtension[] = [
  gfmAutolinkLiteral(),
  gfmStrikethrough({ singleTilde: false }),
  gfmTable(),
  math(),
  vaultSyntax(),
];

export const FROM_MARKDOWN_EXTENSIONS: FromMarkdownExtension[] = [
  gfmAutolinkLiteralFromMarkdown(),
  gfmStrikethroughFromMarkdown(),
  gfmTableFromMarkdown(),
  mathFromMarkdown(),
  vaultFromMarkdown(),
];

export const TO_MARKDOWN_EXTENSIONS: ToMarkdownExtension[] = [
  gfmAutolinkLiteralToMarkdown(),
  gfmStrikethroughToMarkdown(),
  gfmTableToMarkdown(),
  mathToMarkdown(),
  vaultToMarkdown(),
];

/** A unified plugin that adds the vault syntax to remark-parse and
 * remark-stringify, as remark-gfm does for GFM. */
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const COMMENT = /%%[\s\S]*?(?:%%|$)|<!--[\s\S]*?(?:-->|$)/g;

/** The Markdown without the comments Obsidian hides: `%% … %%` and
 * `<!-- … -->`, inline or across lines, and an unclosed one to the end, as
 * Obsidian shows it. Fenced code blocks and inline code are left alone. */
export function stripComments(markdown: string): string {
  const out: string[] = [];
  let prose: string[] = [];
  let fence: string | undefined;
  const flush = () => {
    if (prose.length === 0) return;
    const code: string[] = [];
    const text = prose
      .join("\n")
      .replace(/(`+)[^`]*?\1/g, (span) => `\uE000${code.push(span) - 1}\uE000`)
      .replace(COMMENT, "")
      .replace(
        /\uE000(\d+)\uE000/g,
        (_, index: string) => code[Number(index)] ?? "",
      );
    out.push(text);
    prose = [];
  };
  for (const line of markdown.split("\n")) {
    const marker = FENCE.exec(line)?.[1];
    if (fence) {
      out.push(line);
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) {
        fence = undefined;
      }
    } else if (marker) {
      flush();
      fence = marker;
      out.push(line);
    } else {
      prose.push(line);
    }
  }
  flush();
  return out.join("\n");
}

export function remarkVaultSyntax(this: Processor): undefined {
  const data = this.data();
  (data.micromarkExtensions ??= []).push(...MICROMARK_EXTENSIONS);
  (data.fromMarkdownExtensions ??= []).push(...FROM_MARKDOWN_EXTENSIONS);
  (data.toMarkdownExtensions ??= []).push(...TO_MARKDOWN_EXTENSIONS);
  return undefined;
}

// --------------------------------------------------------------------------
// HTML builders, shared with the Lexical renderer

const ESCAPES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES.get(char) ?? char);
}

/** Links may go to web, mail and site addresses only. */
export const SAFE_URL = /^(https?:|mailto:|\/|#)/i;

// Galleries: a row of thumbnails with an optional label; "large" and "full"
// pictures are bigger. A picture on its own is a gallery of one.
export const THUMB_WIDTH = { normal: 480, large: 960, full: 1400 };
export type Size = keyof typeof THUMB_WIDTH;

export function sizeOf(value: string | undefined): Size {
  return value === "large" || value === "full" ? value : "normal";
}

const YOUTUBE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/;

/** The id of a YouTube video link, or undefined for any other link. */
export function youtubeId(url: string | null | undefined): string | undefined {
  return url ? YOUTUBE.exec(url.trim())?.[1] : undefined;
}

export function figure(inner: string, caption: string, size: Size): string {
  const open = size === "normal" ? "<figure>" : `<figure class="${size}">`;
  const text = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `${open}${inner}${text}</figure>`;
}

/** A picture by media id, with its alt text. */
export function picture(
  id: string,
  alt: string,
  size: Size,
  caption: string,
): string {
  if (!id) return "";
  const src = `/media/${id}?width=${THUMB_WIDTH[size]}`;
  return figure(
    `<img src="${src}" alt="${escapeHtml(alt)}" loading="lazy">`,
    caption.trim(),
    size,
  );
}

/** A YouTube video's thumbnail linking to it; `poster` is a media id. */
export function video(url: string, caption: string, poster?: string): string {
  const id = youtubeId(url);
  if (!id) return "";
  // A bare link's text is the address itself, not a caption.
  const text = caption.trim() === url ? "" : caption.trim();
  const src = poster
    ? `/media/${poster}?width=${THUMB_WIDTH.normal}`
    : `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const alt = `Play ${text || "the video"} on YouTube`;
  return figure(
    `<a class="video" href="${escapeHtml(url)}" data-no-peek><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy"></a>`,
    text,
    "normal",
  );
}

/** Thumbnails that wrap, or with `row` a single row that scrolls sideways
 * (src/lib/gallery-row.ts adds its fades and arrows). */
export function gallery(label: string, items: string[], row = false): string {
  const heading = label
    ? `<p class="gallery-label">${escapeHtml(label.replace(/:\s*$/, ""))}</p>`
    : "";
  return row
    ? `<div class="gallery gallery--row">${heading}<div class="gallery-strip"><div class="gallery-track">${items.join("")}</div></div></div>`
    : `<div class="gallery">${heading}${items.join("")}</div>`;
}

/** How a logo adapts to the page: its classes and dark variant. */
export interface Logo {
  classes: string;
  /** Media id of the version for a dark page, when the logo has one. */
  dark?: string;
}

const TONES = new Map([
  ["white", "logo-needs-invert"],
  ["black", "logo-needs-dark-invert"],
  ["monochrome", "logo-exact-monochrome"],
]);

/** A logo's classes from its media `contrast`; a dark variant needs none. */
export function logoOf(
  contrast: string | null | undefined,
  dark: string | null | undefined,
): Logo {
  if (dark) return { classes: "logo", dark };
  const tone = TONES.get(contrast ?? "");
  return { classes: tone ? `logo ${tone}` : "logo" };
}

/** The `<img>` of a logo, inside a `<picture>` when it has a dark variant. */
export function logoPicture(img: string, dark: string | undefined): string {
  return dark
    ? `<picture><source media="(prefers-color-scheme: dark)" srcset="/media/${dark}?width=64&format=webp">${img}</picture>`
    : img;
}

/** An inline logo by media id. */
export function logoHtml(id: string, logo: Logo | undefined): string {
  const img = `<img src="/media/${id}?width=64&amp;format=webp" alt="" class="${logo?.classes ?? "logo"}" loading="lazy">`;
  return logoPicture(img, logo?.dark);
}

/** Years since 2 December 2006; src/lib/home.ts counts on from it. */
export function age(now = Date.now()): number {
  const today = new Date(now);
  const years = today.getUTCFullYear() - 2006;
  const before =
    today.getUTCMonth() < 11 ||
    (today.getUTCMonth() === 11 && today.getUTCDate() < 2);
  return before ? years - 1 : years;
}

export function ageHtml(now = Date.now()): string {
  return `<span id="age">${age(now)}</span>`;
}

/** A display formula; the page loads KaTeX for it. */
export function mathBlockHtml(latex: string): string {
  return `<p>$$${escapeHtml(latex.trim())}$$</p>`;
}

/** The opening of the first gallery, up to its first item. */
const FIRST_GALLERY =
  /<div class="gallery(?: gallery--row)?">(?:<p class="gallery-label">.*?<\/p>)?(?:<div class="gallery-strip"><div class="gallery-track">)?/;

/** A page's walkthrough video (CV entries' demoVideo) leads its first
 * gallery unless `source` already links it; with no gallery it gets one at
 * the top. */
export function withLeadVideo(
  html: string,
  galleries: number,
  source: string,
  url: string | undefined,
): string {
  const id = youtubeId(url);
  if (!url || !id || source.includes(id)) return html;
  const lead = video(url, "Walkthrough");
  return galleries > 0
    ? html.replace(FIRST_GALLERY, (open) => `${open}${lead}`)
    : `${gallery("", [lead])}\n${html}`;
}

// --------------------------------------------------------------------------
// The transform: conventions to HTML, on the mdast tree

/** A file in site/assets, by the name an embed uses. */
export interface VaultMedia {
  id: string;
  alt: string;
  /** Set for files in the Logos folder. */
  logo?: Logo;
}

export interface VaultContext {
  /** A file by its embed target (a file name, folders ignored). */
  media(target: string): VaultMedia | undefined;
  /** A published note's page by its name, or undefined when it has none. */
  note(name: string): string | undefined;
  /** Whether a hover scene of this name exists (src/lib/scenes.ts). */
  isScene(name: string): boolean;
  /** A `mermaid` block as SVG, or undefined to leave its source as code. */
  diagram?(source: string): string | undefined;
  /** Something written that could not be drawn. */
  warn?(message: string): void;
}

export interface VaultRenderState {
  /** The body has a formula, so the page loads KaTeX. */
  math: boolean;
  /** How many galleries were drawn. */
  galleries: number;
}

const ALLOWED_TAG = /^<\/?(kbd|u|sub|sup)>$/i;
const BREAK_TAG = /^<br\s*\/?>$/i;
const CALLOUT = /^\[!([A-Za-z][\w-]*)(?:\|([\w-]*))?\]([+-]?)[ \t]*/;
const SCENE_TITLE = /^scene:([\w-]+)$/;
const ABSOLUTE = /^[a-z][a-z\d+.-]*:/i;

function raw(value: string): Html {
  return { type: "html", value };
}

function isBlank(node: PhrasingContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

/** A paragraph's children split into lines, at soft and hard breaks. */
function lines(
  nodes: PhrasingContent[],
  keepEmpty = false,
): PhrasingContent[][] {
  const out: PhrasingContent[][] = [[]];
  for (const node of nodes) {
    if (node.type === "break") {
      out.push([]);
      continue;
    }
    if (node.type !== "text" || !node.value.includes("\n")) {
      out.at(-1)?.push(node);
      continue;
    }
    node.value.split("\n").forEach((part, index) => {
      if (index > 0) out.push([]);
      if (part) out.at(-1)?.push({ type: "text", value: part });
    });
  }
  return out
    .map((line) => trimLine(line))
    .filter((line) => keepEmpty || line.length > 0);
}

function trimLine(line: PhrasingContent[]): PhrasingContent[] {
  const out = [...line];
  while (out[0] && isBlank(out[0])) out.shift();
  for (let last = out.at(-1); last && isBlank(last); last = out.at(-1)) {
    out.pop();
  }
  const first = out[0];
  if (first?.type === "text")
    out[0] = { ...first, value: first.value.trimStart() };
  const last = out.at(-1);
  if (last?.type === "text") {
    out[out.length - 1] = { ...last, value: last.value.trimEnd() };
  }
  return out;
}

class Transformer {
  constructor(
    private readonly context: VaultContext,
    readonly state: VaultRenderState,
  ) {}

  private warn(message: string): void {
    this.context.warn?.(message);
  }

  blocks(nodes: RootContent[]): RootContent[] {
    return nodes.flatMap((node) => this.block(node));
  }

  private block(node: RootContent): RootContent[] {
    switch (node.type) {
      case "blockquote":
        return (
          this.callout(node) ?? [
            { ...node, children: this.blocksOf(node.children) },
          ]
        );
      case "paragraph":
        return [
          this.lonePicture(node) ?? {
            ...node,
            children: this.inline(node.children),
          },
        ];
      case "heading":
        return [{ ...node, children: this.inline(node.children) }];
      case "list":
        return [
          {
            ...node,
            children: node.children.map((item) => ({
              ...item,
              children: this.blocksOf(item.children),
            })),
          },
        ];
      case "table":
        return [
          {
            ...node,
            children: node.children.map((row) => ({
              ...row,
              children: row.children.map((cell) => ({
                ...cell,
                children: this.inline(cell.children),
              })),
            })),
          },
        ];
      case "code":
        if (node.lang === "html-embed") return [raw(node.value)];
        if (node.lang === "math") return [this.math(node.value)];
        if (node.lang === "mermaid") {
          const svg = this.context.diagram?.(node.value);
          if (svg) return [raw(`<figure class="diagram">${svg}</figure>`)];
        }
        return [node];
      case "math":
        return [this.math(node.value)];
      case "html":
        // Raw HTML outside an html-embed block shows as the text it is.
        return [
          {
            type: "paragraph",
            children: [{ type: "text", value: node.value }],
          },
        ];
      default:
        return [node];
    }
  }

  private blocksOf<T extends RootContent>(nodes: T[]): T[] {
    // SAFETY: a container's children are block content and block() turns
    // each block into blocks (paragraphs, html, lists), so the result is
    // still content the container may hold.
    return this.blocks(nodes) as T[];
  }

  private math(latex: string): Html {
    this.state.math = true;
    return raw(mathBlockHtml(latex));
  }

  private gallery(label: string, items: string[], row = false): Html {
    this.state.galleries += 1;
    return raw(gallery(label, items, row));
  }

  /** A paragraph of one line that starts with a picture embed: a picture
   * on its own, the rest of the line its caption. */
  private lonePicture(node: Paragraph): Html | undefined {
    const all = lines(node.children);
    if (all.length !== 1) return undefined;
    const item = this.galleryItem(all[0] ?? [], false);
    return item ? this.gallery("", [item]) : undefined;
  }

  /** A `> [!gallery]` or folded `> [!note]- Title` callout. */
  private callout(node: Blockquote): RootContent[] | undefined {
    const [first, ...rest] = node.children;
    if (first?.type !== "paragraph") return undefined;
    const head = first.children[0];
    if (head?.type !== "text") return undefined;
    const match = CALLOUT.exec(head.value);
    if (!match) return undefined;
    const [, type = "", meta = "", fold = ""] = match;
    const [title = [], ...lineAfter] = lines(
      [
        { type: "text", value: head.value.slice(match[0].length) },
        ...first.children.slice(1),
      ],
      true,
    );
    const more = lineAfter.filter((line) => line.length > 0);
    const body: RootContent[] = [
      ...(more.length
        ? [{ type: "paragraph", children: joinLines(more) } satisfies Paragraph]
        : []),
      ...rest,
    ];
    if (type.toLowerCase() === "gallery") {
      const items = body.flatMap((block) => {
        if (block.type !== "paragraph") {
          this.warn(`gallery: a ${block.type} is not a picture or video`);
          return [];
        }
        return lines(block.children).flatMap(
          (line) => this.galleryItem(line, true) ?? [],
        );
      });
      return items.length
        ? [this.gallery(toString(title).trim(), items, meta === "row")]
        : [];
    }
    if (fold === "-") {
      return [
        raw(
          `<details><summary>${escapeHtml(toString(title).trim())}</summary>`,
        ),
        ...this.blocks(body),
        raw("</details>"),
      ];
    }
    return undefined;
  }

  /** One line of a gallery: a picture embed and its caption, or a YouTube
   * link (after an embed that is its poster). */
  private galleryItem(
    line: PhrasingContent[],
    warn: boolean,
  ): string | undefined {
    const [first, ...rest] = line;
    let poster: VaultMedia | undefined;
    let tail = rest;
    if (first?.type === "wikiLink" && first.embed) {
      const { target, options } = splitWikiLink(first.value);
      if (options.includes("logo")) return undefined;
      const media = this.context.media(target);
      if (!media) {
        this.warn(`no file named ${target}`);
        return undefined;
      }
      const link = rest.find((node) => !isBlank(node));
      if (!(link?.type === "link" && youtubeId(link.url))) {
        return picture(
          media.id,
          media.alt,
          sizeOf(options.find((o) => o in THUMB_WIDTH)),
          toString(rest).trim(),
        );
      }
      poster = media;
      tail = [link];
    } else if (first) {
      tail = line;
    }
    const link = tail[0];
    if (tail.length === 1 && link?.type === "link" && youtubeId(link.url)) {
      return video(link.url, toString(link), poster?.id);
    }
    if (warn && line.length)
      this.warn(`gallery: "${toString(line)}" is not a picture or video`);
    return undefined;
  }

  inline(nodes: PhrasingContent[]): PhrasingContent[] {
    const out: PhrasingContent[] = [];
    for (let at = 0; at < nodes.length; at += 1) {
      const node = nodes[at];
      if (!node) continue;
      const logo = this.logo(node);
      if (logo === undefined) {
        out.push(...this.inlineNode(node));
        continue;
      }
      const next = nodes[at + 1];
      // A logo right before a link stays on one line with it.
      if (
        next &&
        (next.type === "link" || (next.type === "wikiLink" && !next.embed))
      ) {
        out.push(
          raw(`<span class="logo-word">${logo}`),
          ...this.inlineNode(next),
          raw("</span>"),
        );
        at += 1;
        continue;
      }
      out.push(raw(logo));
    }
    return out;
  }

  /** An inline logo embed's HTML, or undefined for any other node. */
  private logo(node: PhrasingContent): string | undefined {
    if (node.type !== "wikiLink" || !node.embed) return undefined;
    const { target, options } = splitWikiLink(node.value);
    if (!options.includes("logo")) return undefined;
    const media = this.context.media(target);
    if (!media) {
      this.warn(`no file named ${target}`);
      return "";
    }
    return logoHtml(media.id, media.logo);
  }

  private inlineNode(node: PhrasingContent): PhrasingContent[] {
    switch (node.type) {
      case "html":
        if (ALLOWED_TAG.test(node.value))
          return [raw(node.value.toLowerCase())];
        if (BREAK_TAG.test(node.value)) return [{ type: "break" }];
        return [{ type: "text", value: node.value }];
      case "age":
        return [raw(ageHtml())];
      case "inlineMath":
        return [{ type: "text", value: `$${node.value}$` }];
      case "wikiLink":
        return this.wikiLink(node);
      case "link":
        return this.link(node);
      case "image": {
        const media = ABSOLUTE.test(node.url)
          ? undefined
          : this.context.media(decodeURI(node.url));
        if (!media) {
          this.warn(`image ${node.url} is not a file in site/assets`);
          return [];
        }
        return [
          raw(
            `<img src="/media/${media.id}?width=${THUMB_WIDTH.large}" alt="${escapeHtml(media.alt)}" loading="lazy">`,
          ),
        ];
      }
      case "strong":
      case "emphasis":
      case "delete":
        return [{ ...node, children: this.inline(node.children) }];
      default:
        return [node];
    }
  }

  private wikiLink(node: WikiLink): PhrasingContent[] {
    const { target, options } = splitWikiLink(node.value);
    if (node.embed) {
      const media = this.context.media(target);
      if (!media) {
        this.warn(`no file named ${target}`);
        return [];
      }
      return [
        raw(
          `<img src="/media/${media.id}?width=${THUMB_WIDTH.large}" alt="${escapeHtml(media.alt)}" loading="lazy">`,
        ),
      ];
    }
    const text: Text = { type: "text", value: options[0] || target };
    const url = this.context.note(targetName(target));
    if (!url) {
      this.warn(`[[${target}]] is not a published post or CV entry`);
      return [text];
    }
    return [{ type: "link", url, children: [text] }];
  }

  private link(node: Link): PhrasingContent[] {
    const children = this.inline(node.children);
    let url = node.url.trim();
    // A link to a note, as [text](Note.md): its page.
    if (
      url &&
      !ABSOLUTE.test(url) &&
      !url.startsWith("/") &&
      !url.startsWith("#")
    ) {
      const page = this.context.note(targetName(decodeURI(url)));
      if (!page) {
        this.warn(`${url} is not a published post or CV entry`);
        return children;
      }
      url = page;
    }
    if (!url || !SAFE_URL.test(url)) return children;
    const scene = SCENE_TITLE.exec(node.title ?? "")?.[1];
    const link: Link = { type: "link", url, title: null, children };
    if (scene && this.context.isScene(scene)) {
      link.data = { hProperties: { dataScene: scene } };
    }
    return [link];
  }
}

/** Lines back into one run of phrasing content, joined by newlines. */
function joinLines(all: PhrasingContent[][]): PhrasingContent[] {
  const newline: Text = { type: "text", value: "\n" };
  return all.flatMap((line, index) =>
    index === 0 ? line : [newline, ...line],
  );
}

/** Turn every vault convention in `tree` into the site's HTML (as `html`
 * nodes) and drop raw HTML the conventions do not allow. The result is
 * plain mdast for remark-rehype with `allowDangerousHtml`. */
export function transformVault(
  tree: Root,
  context: VaultContext,
  state: VaultRenderState = { math: false, galleries: 0 },
): VaultRenderState {
  const transformer = new Transformer(context, state);
  tree.children = transformer.blocks(tree.children);
  return state;
}

/** The transform as a unified plugin. */
export function remarkVault(options: {
  context: VaultContext;
  state: VaultRenderState;
}) {
  return (tree: Root): void => {
    transformVault(tree, options.context, options.state);
  };
}

// --------------------------------------------------------------------------
// Frontmatter

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** A note's YAML frontmatter text and its body. A note with none has an
 * empty `yaml`. */
export function splitFrontmatter(source: string): {
  yaml: string;
  body: string;
} {
  const text = source.replace(/^﻿/, "");
  const match = FRONTMATTER.exec(text);
  return match
    ? { yaml: match[1] ?? "", body: text.slice(match[0].length) }
    : { yaml: "", body: text };
}
