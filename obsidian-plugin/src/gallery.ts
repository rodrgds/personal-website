// Galleries as Markdown source (docs/vault-content.md, "Pictures and
// galleries"): finding them in a note and the edits the gallery toolbar
// makes. Every edit rewrites only the lines it touches, so the rest of the
// callout stays as written.

import { splitWikiLink, youtubeId } from "../../src/lib/vault/conventions";

const HEADER = /^>[ \t]?\[!gallery(\|[\w-]*)?\]([+-]?)[ \t]*(.*)$/i;
const FENCE = /^\s*(`{3,}|~{3,})/;
const LONE = /^!\[\[[^[\]]+\]\]/;

/** A gallery in a note, by line numbers (0-based, `to` inclusive). */
export interface GalleryBlock {
  from: number;
  to: number;
  /** A `> [!gallery]` callout; a lone picture paragraph when false. */
  callout: boolean;
}

/** Whether a line opens a gallery callout. */
export function isGalleryHeader(line: string): boolean {
  return HEADER.test(line);
}

function isLonePicture(line: string): boolean {
  if (!LONE.test(line)) return false;
  const value = /^!\[\[([^[\]]+)\]\]/.exec(line)?.[1] ?? "";
  return !splitWikiLink(value).options.includes("logo");
}

/** Every gallery callout and lone picture in `lines`, outside code. */
export function findGalleries(lines: string[]): GalleryBlock[] {
  const out: GalleryBlock[] = [];
  let fence: string | undefined;
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at] ?? "";
    const open = FENCE.exec(line)?.[1];
    if (fence) {
      if (open && open[0] === fence[0] && open.length >= fence.length) {
        fence = undefined;
      }
      continue;
    }
    if (open) {
      fence = open;
      continue;
    }
    if (isGalleryHeader(line)) {
      let to = at;
      while (to + 1 < lines.length && (lines[to + 1] ?? "").startsWith(">")) {
        to += 1;
      }
      out.push({ from: at, to, callout: true });
      at = to;
      continue;
    }
    const before = at === 0 ? "" : (lines[at - 1] ?? "");
    const after = lines[at + 1] ?? "";
    if (
      isLonePicture(line) &&
      before.trim() === "" &&
      (after.trim() === "" || at + 1 === lines.length)
    ) {
      out.push({ from: at, to: at, callout: false });
    }
  }
  return out;
}

// --------------------------------------------------------------------------
// One gallery's source

export type Size = "normal" | "large" | "full";

export type GalleryItem =
  | {
      kind: "picture";
      /** The embed's file name. */
      file: string;
      size: Size;
      caption: string;
    }
  | {
      kind: "video";
      url: string;
      /** The poster's file name, when an embed leads the line. */
      poster?: string;
      caption: string;
    }
  | { kind: "other"; text: string };

export interface Gallery {
  callout: boolean;
  row: boolean;
  label: string;
  /** The lines of the block, without their `> ` quote marker. */
  lines: string[];
  /** Indexes into `lines` of the item lines, in order. */
  itemLines: number[];
}

function unquote(line: string): string {
  return line.replace(/^>[ \t]?/, "");
}

export function parseGallery(source: string[], callout: boolean): Gallery {
  if (!callout) {
    return {
      callout: false,
      row: false,
      label: "",
      lines: [...source],
      itemLines: [0],
    };
  }
  const header = HEADER.exec(source[0] ?? "");
  const lines = source.map(unquote);
  const itemLines: number[] = [];
  lines.forEach((line, index) => {
    if (index > 0 && line.trim()) itemLines.push(index);
  });
  return {
    callout: true,
    row: (header?.[1] ?? "").toLowerCase() === "|row",
    label: unescapeMarkdown(header?.[3] ?? "").trim(),
    lines,
    itemLines,
  };
}

/** The block's lines again, quoted. */
export function printGallery(gallery: Gallery): string[] {
  if (!gallery.callout) return [...gallery.lines];
  const head = `> [!gallery${gallery.row ? "|row" : ""}]${gallery.label ? ` ${escapeMarkdown(gallery.label)}` : ""}`;
  return [
    head,
    ...gallery.lines.slice(1).map((line) => (line ? `> ${line}` : ">")),
  ];
}

const MARKDOWN_PUNCTUATION = /[\\`*_[\]<>~$|]/g;

/** Caption text as Markdown that reads back as the same text. */
export function escapeMarkdown(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(MARKDOWN_PUNCTUATION, (char) => `\\${char}`)
    .replace(/\{age\}/g, "\\{age}");
}

export function unescapeMarkdown(text: string): string {
  return text.replace(/\\([!-/:-@[-`{-~])/g, "$1");
}

const EMBED = /^!\[\[([^[\]]+)\]\]/;
const MD_LINK = /^\[((?:\\.|[^\]\\])*)\]\(([^)\s]+)\)\s*$/;
const ANGLE_LINK = /^<([^>\s]+)>\s*$/;
const BARE_LINK = /^(https?:\/\/\S+)\s*$/;

function linkOf(text: string): { url: string; caption: string } | undefined {
  const md = MD_LINK.exec(text);
  if (md) return { url: md[2] ?? "", caption: unescapeMarkdown(md[1] ?? "") };
  const url = ANGLE_LINK.exec(text)?.[1] ?? BARE_LINK.exec(text)?.[1];
  return url ? { url, caption: "" } : undefined;
}

export function parseItem(line: string): GalleryItem {
  const text = line.trim();
  const embed = EMBED.exec(text);
  if (embed) {
    const { target, options } = splitWikiLink(embed[1] ?? "");
    const rest = text.slice(embed[0].length).trim();
    const link = linkOf(rest);
    if (link && youtubeId(link.url)) {
      return {
        kind: "video",
        url: link.url,
        poster: target,
        caption: link.caption,
      };
    }
    const size = options.find((o) => o === "large" || o === "full");
    return {
      kind: "picture",
      file: target,
      size: size === "large" || size === "full" ? size : "normal",
      caption: unescapeMarkdown(rest),
    };
  }
  const link = linkOf(text);
  if (link && youtubeId(link.url)) {
    return { kind: "video", url: link.url, caption: link.caption };
  }
  return { kind: "other", text };
}

export function printItem(item: GalleryItem): string {
  switch (item.kind) {
    case "picture": {
      const size = item.size === "normal" ? "" : `|${item.size}`;
      const caption = escapeMarkdown(item.caption);
      return `![[${item.file}${size}]]${caption ? ` ${caption}` : ""}`;
    }
    case "video": {
      const caption = escapeMarkdown(item.caption);
      const link = caption ? `[${caption}](${item.url})` : `<${item.url}>`;
      return item.poster ? `![[${item.poster}]] ${link}` : link;
    }
    case "other":
      return item.text;
  }
}

/** The gallery's items, in order. */
export function itemsOf(gallery: Gallery): GalleryItem[] {
  return gallery.itemLines.map((index) =>
    parseItem(gallery.lines[index] ?? ""),
  );
}

// --------------------------------------------------------------------------
// Edits: each returns the gallery with the change made.

function withLine(gallery: Gallery, item: number, text: string): Gallery {
  const index = gallery.itemLines[item];
  if (index === undefined) return gallery;
  const lines = [...gallery.lines];
  // A lone picture's line has no quote, and keeps whatever follows.
  lines[index] = text;
  return { ...gallery, lines };
}

/** Change one item. Its options (other than size) are kept as written. */
export function updateItem(
  gallery: Gallery,
  item: number,
  change: (current: GalleryItem) => GalleryItem,
): Gallery {
  const index = gallery.itemLines[item];
  if (index === undefined) return gallery;
  const current = parseItem(gallery.lines[index] ?? "");
  const next = change(current);
  if (next.kind === "picture" && current.kind === "picture") {
    return withLine(
      gallery,
      item,
      printPicture(gallery.lines[index] ?? "", next),
    );
  }
  return withLine(gallery, item, printItem(next));
}

/** A picture line rewritten with a new size and caption, keeping any other
 * embed options (`|alt text`) it had. */
function printPicture(
  line: string,
  item: GalleryItem & { kind: "picture" },
): string {
  const embed = EMBED.exec(line.trim());
  const { options } = splitWikiLink(embed?.[1] ?? "");
  const kept = options.filter((o) => o !== "large" && o !== "full" && o);
  if (item.size !== "normal") kept.unshift(item.size);
  const caption = escapeMarkdown(item.caption);
  const value = [item.file, ...kept].join("|");
  return `![[${value}]]${caption ? ` ${caption}` : ""}`;
}

export function setCaption(
  gallery: Gallery,
  item: number,
  caption: string,
): Gallery {
  return updateItem(gallery, item, (current) =>
    current.kind === "other" ? current : { ...current, caption },
  );
}

export function setSize(gallery: Gallery, item: number, size: Size): Gallery {
  return updateItem(gallery, item, (current) =>
    current.kind === "picture" ? { ...current, size } : current,
  );
}

/** The next size in normal, large, full. */
export function nextSize(size: Size): Size {
  return size === "normal" ? "large" : size === "large" ? "full" : "normal";
}

/** Swap an item with its neighbour (`by` is -1 or 1). */
export function moveItem(gallery: Gallery, item: number, by: -1 | 1): Gallery {
  const a = gallery.itemLines[item];
  const b = gallery.itemLines[item + by];
  if (a === undefined || b === undefined) return gallery;
  const lines = [...gallery.lines];
  [lines[a], lines[b]] = [lines[b] ?? "", lines[a] ?? ""];
  return { ...gallery, lines };
}

export function removeItem(gallery: Gallery, item: number): Gallery {
  const index = gallery.itemLines[item];
  if (index === undefined) return gallery;
  const lines = gallery.lines.filter((_, at) => at !== index);
  const itemLines = gallery.itemLines
    .filter((_, at) => at !== item)
    .map((at) => (at > index ? at - 1 : at));
  return { ...gallery, lines, itemLines };
}

/** Add lines (item Markdown) at the end. A lone picture becomes a callout. */
export function appendItems(gallery: Gallery, items: string[]): Gallery {
  const base = gallery.callout ? gallery : toCallout(gallery);
  const lines = [...base.lines, ...items];
  const itemLines = [
    ...base.itemLines,
    ...items.map((_, at) => base.lines.length + at),
  ];
  return { ...base, lines, itemLines };
}

export function setRow(gallery: Gallery, row: boolean): Gallery {
  return { ...(gallery.callout ? gallery : toCallout(gallery)), row };
}

export function setLabel(gallery: Gallery, label: string): Gallery {
  return { ...(gallery.callout ? gallery : toCallout(gallery)), label };
}

/** A lone picture as a gallery callout of one. */
export function toCallout(gallery: Gallery): Gallery {
  if (gallery.callout) return gallery;
  return {
    callout: true,
    row: false,
    label: "",
    lines: ["", ...gallery.lines],
    itemLines: gallery.itemLines.map((at) => at + 1),
  };
}
