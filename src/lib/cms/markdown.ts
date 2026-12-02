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

export function renderMarkdown(source: string | null | undefined): string {
  if (!source?.trim()) return "";
  const html = markdown.render(rewriteAssetUrls(source));
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      a: ["href", "title", "rel"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      video: ["src", "controls", "poster", "width", "height"],
      source: ["src", "type"],
      iframe: ["src", "title", "allow", "allowfullscreen", "width", "height"],
      code: ["class"],
      div: ["style"],
      link: ["rel", "href", "crossorigin"],
      "*": ["id"],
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

/** Plain text for descriptions and RSS summaries. */
export function markdownToText(source: string | null | undefined): string {
  return sanitizeHtml(renderMarkdown(source), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/\s+/g, " ")
    .trim();
}
