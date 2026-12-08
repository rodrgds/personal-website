import { isHoverScene } from "../../../cms/src/scenes";
import { pathOf } from "../../../cms/src/site";
import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../json";
import { getLogos, logoPicture, type Logo } from "./logos";

/**
 * Payload's rich text (a Lexical editor state) as the site's HTML: posts,
 * CV entries and the home page bios. Each block in cms/src/blocks.ts has a
 * case here. Read documents with `depth=1`, so pictures carry their alt
 * text and internal links their slug.
 *
 * Only the admin writes this content, and every text and attribute is
 * escaped here, with links limited to web, mail and site addresses.
 */

/** The parts of a Lexical node this reads. */
export interface LexicalNode {
  type: string;
  children?: LexicalNode[];
  text?: string;
  format?: number | string;
  tag?: string;
  listType?: string;
  start?: number;
  checked?: boolean;
  /** Block, inline block, link and upload fields. */
  fields?: JsonObject;
  /** An upload's media: an id or a populated document. */
  value?: JsonValue;
}

export interface LexicalState {
  root: LexicalNode;
}

/** A node read from stored JSON, or null when it is not one. */
function nodeOf(value: JsonValue): LexicalNode | null {
  if (!value || !isJsonObject(value) || !isJsonString(value.type)) return null;
  const { format, start, checked } = value;
  return {
    type: value.type,
    children: Array.isArray(value.children)
      ? value.children.flatMap((child) => nodeOf(child) ?? [])
      : undefined,
    text: isJsonString(value.text) ? value.text : undefined,
    format: isJsonNumber(format) || isJsonString(format) ? format : undefined,
    tag: isJsonString(value.tag) ? value.tag : undefined,
    listType: isJsonString(value.listType) ? value.listType : undefined,
    start: isJsonNumber(start) ? start : undefined,
    checked: checked === true,
    fields:
      value.fields && isJsonObject(value.fields) ? value.fields : undefined,
    value: value.value,
  };
}

/** A rich text field's editor state (as Payload's generated types describe
 * it), or null when it holds none. */
export function richTextOf(
  value: { root: object } | null | undefined,
): LexicalState | null {
  // SAFETY: the field was read from Payload's JSON response; nodeOf checks
  // each node's shape before it is used.
  return value ? stateOf(value as JsonValue) : null;
}

/** An editor state nested in a block's fields, or null when it is none. */
function stateOf(value: JsonValue | undefined): LexicalState | null {
  if (value === undefined || !isJsonObject(value)) return null;
  const root = value.root === undefined ? null : nodeOf(value.root);
  return root ? { root } : null;
}

export interface RenderOptions {
  /** A YouTube walkthrough to lead the first gallery (CV entries). */
  video?: string;
}

export interface Rendered {
  html: string;
  /** The body has a formula, so the page loads KaTeX. */
  math: boolean;
}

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

const SAFE_URL = /^(https?:|mailto:|\/|#)/i;

function str(value: JsonValue | undefined): string {
  if (isJsonString(value)) return value;
  if (isJsonNumber(value)) return String(value);
  return "";
}

function idOf(value: JsonValue | undefined): string {
  return value !== undefined && isJsonObject(value)
    ? str(value.id)
    : str(value);
}

const NO_FIELDS: JsonObject = {};

// Galleries (AGENTS.md, "Pictures in Markdown"): a row of thumbnails with an
// optional label; "large" and "full" pictures are bigger. A picture on its
// own is a gallery of one.
const THUMB_WIDTH = { normal: 480, large: 960, full: 1400 };
type Size = keyof typeof THUMB_WIDTH;

function sizeOf(value: JsonValue | undefined): Size {
  return value === "large" || value === "full" ? value : "normal";
}

const YOUTUBE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/;

/** The id of a YouTube video link, or undefined for any other link. */
export function youtubeId(url: string | null | undefined): string | undefined {
  return url ? YOUTUBE.exec(url.trim())?.[1] : undefined;
}

function figure(inner: string, caption: string, size: Size): string {
  const open = size === "normal" ? "<figure>" : `<figure class="${size}">`;
  const text = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `${open}${inner}${text}</figure>`;
}

function picture(
  media: JsonValue | undefined,
  size: Size,
  caption: string,
): string {
  const id = idOf(media);
  if (!id) return "";
  const alt = media !== undefined && isJsonObject(media) ? str(media.alt) : "";
  const src = `/media/${id}?width=${THUMB_WIDTH[size]}`;
  return figure(
    `<img src="${src}" alt="${escapeHtml(alt)}" loading="lazy">`,
    caption.trim(),
    size,
  );
}

function video(url: string, caption: string, poster?: string): string {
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
function gallery(label: string, items: string[], row = false): string {
  const heading = label
    ? `<p class="gallery-label">${escapeHtml(label.replace(/:\s*$/, ""))}</p>`
    : "";
  return row
    ? `<div class="gallery gallery--row">${heading}<div class="gallery-strip"><div class="gallery-track">${items.join("")}</div></div></div>`
    : `<div class="gallery">${heading}${items.join("")}</div>`;
}

const FORMATS: [flag: number, tag: string][] = [
  [1, "strong"],
  [2, "em"],
  [4, "s"],
  [8, "u"],
  [16, "code"],
  [32, "sub"],
  [64, "sup"],
];

/** Years since 2 December 2006; src/lib/home.ts counts on from it. */
function age(now = Date.now()): number {
  const today = new Date(now);
  const years = today.getUTCFullYear() - 2006;
  const before =
    today.getUTCMonth() < 11 ||
    (today.getUTCMonth() === 11 && today.getUTCDate() < 2);
  return before ? years - 1 : years;
}

class Renderer {
  math = false;
  private galleries = 0;

  constructor(private readonly logos: Map<string, Logo>) {}

  blocks(nodes: LexicalNode[] | undefined): string {
    return (nodes ?? [])
      .map((node) => this.block(node))
      .filter(Boolean)
      .join("\n");
  }

  /** How many galleries the last render drew. */
  get galleryCount(): number {
    return this.galleries;
  }

  private block(node: LexicalNode): string {
    switch (node.type) {
      case "paragraph": {
        const inner = this.inline(node.children);
        return inner.trim() ? `<p>${inner}</p>` : "";
      }
      case "heading": {
        const level = /^h[1-6]$/.test(node.tag ?? "") ? node.tag : "h2";
        return `<${level}>${this.inline(node.children)}</${level}>`;
      }
      case "quote": {
        const children = node.children ?? [];
        const nested = children.some((child) =>
          ["paragraph", "list", "heading", "quote"].includes(child.type),
        );
        const inner = nested
          ? this.blocks(children)
          : `<p>${this.inline(children)}</p>`;
        return `<blockquote>${inner}</blockquote>`;
      }
      case "list":
        return this.list(node);
      case "horizontalrule":
        return "<hr>";
      case "upload": {
        const fields = node.fields ?? NO_FIELDS;
        const item = picture(
          node.value,
          sizeOf(fields.size),
          str(fields.caption),
        );
        return item ? this.gallery("", [item]) : "";
      }
      case "block":
        return this.blockField(node.fields ?? NO_FIELDS);
      case "table":
        return this.table(node);
      default:
        // Unknown block types keep their text rather than vanish.
        return node.children ? `<p>${this.inline(node.children)}</p>` : "";
    }
  }

  private gallery(label: string, items: string[], row = false): string {
    this.galleries += 1;
    return gallery(label, items, row);
  }

  private list(node: LexicalNode): string {
    const tag = node.listType === "number" ? "ol" : "ul";
    const start =
      tag === "ol" && node.start && node.start !== 1
        ? ` start="${node.start}"`
        : "";
    const items: { own: string; nested: string[] }[] = [];
    for (const item of node.children ?? []) {
      const children = item.children ?? [];
      const nested = children
        .filter((child) => child.type === "list")
        .map((child) => this.list(child));
      const own = children.filter((child) => child.type !== "list");
      const previous = items.at(-1);
      // Lexical nests a list in an item of its own after its parent item.
      if (own.length === 0 && nested.length > 0 && previous) {
        previous.nested.push(...nested);
        continue;
      }
      const task =
        node.listType === "check" ? (item.checked ? "[x] " : "[ ] ") : "";
      items.push({ own: task + this.inline(own), nested });
    }
    const lis = items
      .map(({ own, nested }) => `<li>${own}${nested.join("")}</li>`)
      .join("");
    return `<${tag}${start}>${lis}</${tag}>`;
  }

  private blockField(fields: JsonObject): string {
    switch (fields.blockType) {
      case "Code": {
        const language = str(fields.language);
        const attr =
          language && language !== "plaintext"
            ? ` class="language-${escapeHtml(language)}"`
            : "";
        return `<pre><code${attr}>${escapeHtml(str(fields.code))}\n</code></pre>`;
      }
      case "gallery":
        return this.galleryBlock(fields);
      case "details": {
        const body = stateOf(fields.body);
        return `<details><summary>${escapeHtml(str(fields.summary))}</summary>${this.blocks(body?.root.children)}</details>`;
      }
      case "html":
        // Admin-written and trusted (cms/src/blocks.ts): as written.
        return str(fields.html);
      case "math":
        this.math = true;
        return `<p>$$${escapeHtml(str(fields.latex).trim())}$$</p>`;
      default:
        return "";
    }
  }

  private galleryBlock(fields: JsonObject): string {
    const items = (Array.isArray(fields.items) ? fields.items : [])
      .filter(isJsonObject)
      .map((item) =>
        item.kind === "video"
          ? video(
              str(item.youtube),
              str(item.caption),
              idOf(item.image) || undefined,
            )
          : picture(item.image, sizeOf(item.size), str(item.caption)),
      )
      .filter(Boolean);
    return items.length
      ? this.gallery(str(fields.label).trim(), items, fields.layout === "row")
      : "";
  }

  private table(node: LexicalNode): string {
    const rows = (node.children ?? []).map((row, index) => {
      const cell = index === 0 ? "th" : "td";
      const cells = (row.children ?? []).map(
        (child) =>
          `<${cell}>${(child.children ?? []).map((part) => this.inline(part.children ?? [part])).join(" ")}</${cell}>`,
      );
      return `<tr>${cells.join("")}</tr>`;
    });
    const [head = "", ...body] = rows;
    return `<table><thead>${head}</thead><tbody>${body.join("")}</tbody></table>`;
  }

  inline(nodes: LexicalNode[] | undefined): string {
    const list = nodes ?? [];
    let out = "";
    for (let at = 0; at < list.length; at += 1) {
      const node = list[at];
      if (!node) continue;
      const logo = this.logo(node);
      const next = list[at + 1];
      // A logo right before a link stays on one line with it.
      if (logo && next?.type === "link") {
        out += `<span class="logo-word">${logo}${this.inlineNode(next)}</span>`;
        at += 1;
        continue;
      }
      out += logo ?? this.inlineNode(node);
    }
    return out;
  }

  /** An inline Logo block's picture, or undefined for any other node. */
  private logo(node: LexicalNode): string | undefined {
    const fields = node.fields ?? NO_FIELDS;
    if (node.type !== "inlineBlock" || fields.blockType !== "logo") {
      return undefined;
    }
    const id = idOf(fields.file);
    if (!id) return "";
    const logo = this.logos.get(id);
    const img = `<img src="/media/${id}?width=64&amp;format=webp" alt="" class="${logo?.classes ?? "logo"}" loading="lazy">`;
    return logoPicture(img, logo?.dark);
  }

  private inlineNode(node: LexicalNode): string {
    switch (node.type) {
      case "text":
        return this.text(node);
      case "linebreak":
        return "<br>";
      case "tab":
        return "\t";
      case "link":
      case "autolink":
        return this.link(node);
      case "inlineBlock": {
        const fields = node.fields ?? NO_FIELDS;
        if (fields.blockType === "kbd") {
          return `<kbd>${escapeHtml(str(fields.keys))}</kbd>`;
        }
        if (fields.blockType === "age") return `<span id="age">${age()}</span>`;
        return "";
      }
      default:
        return this.inline(node.children);
    }
  }

  private text(node: LexicalNode): string {
    const format = Number(node.format) || 0;
    let html = escapeHtml(node.text ?? "");
    for (const [flag, tag] of FORMATS) {
      if (format & flag) html = `<${tag}>${html}</${tag}>`;
    }
    return html;
  }

  private link(node: LexicalNode): string {
    const text = this.inline(node.children);
    const fields = node.fields ?? NO_FIELDS;
    const url = href(fields);
    // A hover scene picked in the CMS plays when the link is hovered
    // (src/lib/scenes.ts).
    const name = str(fields.scene);
    const scene = isHoverScene(name) ? ` data-scene="${name}"` : "";
    return url && SAFE_URL.test(url)
      ? `<a href="${escapeHtml(url)}"${scene}>${text}</a>`
      : text;
  }
}

/** A link's address; internal links point at the document's page. */
function href(fields: JsonObject): string {
  const doc = fields.doc;
  if (fields.linkType !== "internal" || !doc || !isJsonObject(doc)) {
    return str(fields.url).trim();
  }
  const value = doc.value;
  const slug = value && isJsonObject(value) ? str(value.slug) : "";
  const kind = doc.relationTo;
  if (slug && (kind === "posts" || kind === "cv-entries")) {
    return pathOf({ kind, id: Number(idOf(value)) }, slug);
  }
  return str(fields.url).trim();
}

/** The opening of the first gallery, up to its first item. */
const FIRST_GALLERY =
  /<div class="gallery(?: gallery--row)?">(?:<p class="gallery-label">.*?<\/p>)?(?:<div class="gallery-strip"><div class="gallery-track">)?/;

/** A rich text field as HTML. */
export async function renderRichText(
  state: LexicalState | null | undefined,
  options: RenderOptions = {},
): Promise<Rendered> {
  const renderer = new Renderer(await getLogos());
  let html = state ? renderer.blocks(state.root.children) : "";
  // The page's walkthrough video leads the first gallery unless the body
  // already links it; with no gallery it gets one at the top.
  const id = youtubeId(options.video);
  if (options.video && id && !JSON.stringify(state ?? "").includes(id)) {
    const lead = video(options.video, "Walkthrough");
    html =
      renderer.galleryCount > 0
        ? html.replace(FIRST_GALLERY, (open) => `${open}${lead}`)
        : `${gallery("", [lead])}\n${html}`;
  }
  return { html, math: renderer.math };
}
