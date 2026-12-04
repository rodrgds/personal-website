import MarkdownIt from "markdown-it";
import sanitizeHtml from "sanitize-html";

import { rewriteAssetUrls } from "./media";

// Bodies come from Directus, where only Rodrigo writes, so they may carry a
// little HTML (a figure, a details block, an embedded video). It still goes
// through an allowlist so a leaked token cannot inject scripts.
const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
});
markdown.validateLink = (url: string) =>
  /^(https?:|mailto:|\/|#)/i.test(url.trim());

type Token = ReturnType<typeof markdown.parseInline>[number];

/** What a page can add to a body: a walkthrough video for its first gallery. */
interface RenderEnv extends Record<string | symbol, unknown> {
  video?: string;
}

/** A token attribute as text ("" when it is missing). */
function attr(token: Token | undefined, name: string): string {
  return String(token?.attrGet(name) ?? "");
}

// Galleries (documented in AGENTS.md, "Pictures in Markdown"): a paragraph
// whose lines are all pictures or YouTube links is a row of thumbnails, and
// a first line of plain text above them is the row's label. A picture's
// title may name a size: "large", "full", or "large: caption"; any other
// title is its caption.
const SIZES = new Set(["large", "full"]);
/** How wide a copy each size asks /media for. */
const THUMB_WIDTH = { small: 480, large: 960, full: 1400 };

const YOUTUBE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/;

/** The id of a YouTube video link, or undefined for any other link. */
export function youtubeId(url: string | null | undefined): string | undefined {
  return url ? YOUTUBE.exec(url.trim())?.[1] : undefined;
}

const { escapeHtml } = markdown.utils;

function sized(src: string, width: number): string {
  if (!src.startsWith("/media/")) return src;
  const [path, query] = src.split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(width));
  return `${path}?${params}`;
}

function figure(inner: string, caption: string, size?: string): string {
  const open = size ? `<figure class="${size}">` : "<figure>";
  const text = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `${open}${inner}${text}</figure>`;
}

function pictureItem(image: Token, env: RenderEnv): string {
  const alt = markdown.renderer.renderInlineAsText(
    image.children ?? [],
    markdown.options,
    env,
  );
  const title = attr(image, "title");
  const [, word = "", rest = ""] = /^(\w+)(?::\s*(.*))?$/.exec(title) ?? [];
  const size = SIZES.has(word) ? word : undefined;
  const caption = size ? rest : title;
  const src = sized(
    attr(image, "src"),
    THUMB_WIDTH[size === "large" || size === "full" ? size : "small"],
  );
  return figure(
    `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`,
    caption,
    size,
  );
}

function videoItem(url: string, label: string, poster?: string): string {
  const id = youtubeId(url) ?? "";
  // A bare link's text is the address itself, not a caption.
  const text = label.replace(/^\s*▶\s*/, "").trim();
  const caption = text === url ? "" : text;
  const src = poster
    ? sized(poster, THUMB_WIDTH.small)
    : `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const alt = `Play ${caption || "the video"} on YouTube`;
  return figure(
    `<a class="video" href="${escapeHtml(url)}" data-no-peek><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy"></a>`,
    caption,
  );
}

/** The paragraph's inline tokens split at line breaks, blank text dropped. */
function lines(children: Token[]): Token[][] {
  const result: Token[][] = [[]];
  for (const token of children) {
    if (token.type === "softbreak" || token.type === "hardbreak") {
      result.push([]);
    } else if (!(token.type === "text" && !token.content.trim())) {
      result.at(-1)?.push(token);
    }
  }
  return result.filter((line) => line.length > 0);
}

/** One line as gallery items, or null when it is not only pictures/videos. */
function itemsOf(line: Token[], env: RenderEnv): string[] | null {
  const items: string[] = [];
  for (let at = 0; at < line.length; at += 1) {
    const token = line[at];
    if (token?.type === "image") {
      items.push(pictureItem(token, env));
      continue;
    }
    if (token?.type !== "link_open") return null;
    const href = attr(token, "href");
    const end = line.findIndex(
      (other, index) => index > at && other.type === "link_close",
    );
    if (!youtubeId(href) || end < 0) return null;
    const inside = line.slice(at + 1, end);
    const poster = inside.length === 1 && inside[0]?.type === "image";
    const label = markdown.renderer.renderInlineAsText(
      poster ? (inside[0]?.children ?? []) : inside,
      markdown.options,
      env,
    );
    items.push(videoItem(href, label, poster ? attr(inside[0], "src") : ""));
    at = end;
  }
  return items;
}

interface Gallery {
  index: number;
  label: string;
  items: string[];
}

function galleryHtml({ label, items }: Gallery): string {
  const heading = label ? `<p class="gallery-label">${label}</p>` : "";
  return `<div class="gallery">${heading}${items.join("")}</div>\n`;
}

markdown.core.ruler.push("gallery", (state) => {
  const env: RenderEnv = state.env ?? {};
  const galleries: Gallery[] = [];
  state.tokens.forEach((token, index) => {
    const inline = state.tokens[index + 1];
    if (token.type !== "paragraph_open" || token.hidden || !inline) return;
    const rows = lines(inline.children ?? []);
    const parsed = rows.map((line) => itemsOf(line, env));
    const labelled = parsed.length > 1 && parsed[0] === null;
    const pictures = labelled ? parsed.slice(1) : parsed;
    if (pictures.length === 0 || !pictures.every(Array.isArray)) return;
    const label = labelled
      ? markdown.renderer
          .renderInline(rows[0] ?? [], markdown.options, env)
          .replace(/:\s*$/, "")
      : "";
    if (labelled && /<img\b/.test(label)) return;
    galleries.push({
      index,
      label,
      items: pictures.flatMap((row) => row ?? []),
    });
  });
  const video = youtubeId(env.video);
  const lead =
    video && env.video && !state.src.includes(video)
      ? videoItem(env.video, "Walkthrough")
      : undefined;
  // The page's walkthrough video leads the first gallery unless the body
  // already links it; with no gallery it gets one at the top.
  if (lead) galleries[0]?.items.unshift(lead);
  // Each gallery's paragraph (open, inline, close) becomes one HTML block,
  // replaced from the end so earlier indexes stay put.
  for (const gallery of [...galleries].reverse()) {
    const block = new state.Token("html_block", "", 0);
    block.content = galleryHtml(gallery);
    state.tokens.splice(gallery.index, 3, block);
  }
  if (lead && galleries.length === 0) {
    const block = new state.Token("html_block", "", 0);
    block.content = galleryHtml({ index: 0, label: "", items: [lead] });
    state.tokens.unshift(block);
  }
});

const ALLOWED_TAGS = [
  ...sanitizeHtml.defaults.allowedTags,
  "img",
  "figure",
  "figcaption",
  "details",
  "summary",
  "video",
  "source",
  "iframe",
  "sup",
  "sub",
  "kbd",
  "del",
  "link",
];

const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

const YOUTUBE_EMBED = /^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//;

export function renderMarkdown(
  source: string | null | undefined,
  env: RenderEnv = {},
): string {
  if (!source?.trim() && !env.video) return "";
  const html = markdown.render(rewriteAssetUrls(source ?? ""), env);
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      a: ["href", "title", "rel", "data-no-peek"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      video: ["src", "controls", "poster", "width", "height"],
      source: ["src", "type"],
      iframe: ["src", "title", "allow", "allowfullscreen", "width", "height"],
      code: ["class"],
      div: ["style"],
      link: ["rel", "href", "crossorigin"],
      "*": ["id"],
    },
    // Only the gallery's own classes (see above).
    allowedClasses: {
      div: ["gallery"],
      p: ["gallery-label"],
      figure: ["large", "full"],
      a: ["video"],
    },
    // Font samples set their face inline; nothing else may be styled.
    allowedStyles: { div: { "font-family": [/^[\w\s',-]+$/] } },
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com"],
    // Embeds only from YouTube, stylesheets only from Google Fonts.
    exclusiveFilter: (frame) =>
      (frame.tag === "iframe" &&
        !YOUTUBE_EMBED.test(frame.attribs.src ?? "")) ||
      (frame.tag === "link" && !FONT_HOSTS.test(frame.attribs.href ?? "")),
    transformTags: {
      img: (tagName, attribs) => ({
        tagName,
        attribs: { loading: "lazy", ...attribs },
      }),
    },
  });
}
