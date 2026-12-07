/**
 * The site's Markdown (as Directus stores it) to Lexical, with the site's
 * own conventions turned into the editor's blocks:
 *
 * - a paragraph of only pictures and YouTube links (with an optional label
 *   line) is a Gallery block; a single picture alone is an image, with the
 *   size and caption its title named ("large", "full: caption", "caption");
 * - a logo (a file in the Logos folder) in a line is an inline Logo block;
 * - `<kbd>` is an inline Key block;
 * - `<div style="font-family: …">` is a Font sample block, loading the
 *   Google Fonts stylesheet the post's `<link>` named.
 *
 * Fenced code is left alone. Markers like ⟦block:3⟧ stand in for nodes
 * while Payload's Markdown parser runs and are swapped for them after.
 */
import { randomUUID } from "node:crypto";

import {
  convertMarkdownToLexical,
  type editorConfigFactory,
} from "@payloadcms/richtext-lexical";

import { CODE_LANGUAGES } from "../src/blocks";

/** Directus file id to Payload media id, and which files are logos. */
export interface Files {
  ids: Map<string, number>;
  logos: Set<string>;
  /** Alt text the Markdown gave each picture; it goes on the media item. */
  alts: Map<number, string>;
}

type EditorConfig = ReturnType<typeof editorConfigFactory.fromField>;
type EditorState = ReturnType<typeof convertMarkdownToLexical>;

interface LexicalNode {
  type: string;
  version: number;
  text?: string;
  children?: LexicalNode[];
  fields?: object;
  relationTo?: string;
  value?: number | string | object;
}

interface Item {
  id: string;
  kind: "picture" | "video";
  image?: number;
  youtube?: string;
  caption?: string;
  size: "normal" | "large" | "full";
}

const FENCE = /(^```[^\n]*\n[\s\S]*?^```[ \t]*$)/m;
const IMAGE =
  /!\[([^\]]*)\]\(\/media\/([0-9a-f-]{36})[^)\s]*(?:\s+"([^"]*)")?\)/g;
const YOUTUBE =
  /\[(!\[[^\]]*\]\([^)]*\)|[^\]]*)\]\((https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/[^)\s]+)\)/g;
const FONT_SAMPLE =
  /<div style="font-family:\s*([^"]+)">\s*\n([\s\S]*?)\n\s*<\/div>/g;
const STYLESHEET =
  /<link\s+href="(https:\/\/fonts\.googleapis\.com\/css2[^"]*)"/;
const MARKER = /⟦(\w+):([^⟧]*)⟧/;
const LANGUAGES = new Set(Object.keys(CODE_LANGUAGES));

const marker = (kind: string, value: string | number) => `⟦${kind}:${value}⟧`;

/** A picture title: "large", "full", "large: caption" or a caption. */
function titleParts(title: string | undefined): Pick<Item, "size" | "caption"> {
  const [first = "", ...rest] = (title ?? "").split(":");
  const named = first.trim();
  if (named === "large" || named === "full") {
    return { size: named, caption: rest.join(":").trim() || undefined };
  }
  return { size: "normal", caption: title?.trim() || undefined };
}

class Converter {
  private readonly nodes: LexicalNode[] = [];

  constructor(
    private readonly files: Files,
    private readonly editorConfig: EditorConfig,
    private readonly stylesheet: string | undefined,
  ) {}

  convert(markdown: string): EditorState {
    // Font samples first: their text can hold fenced code of its own.
    const prepared = this.fontSamples(markdown)
      .split(FENCE)
      .map((part, index) => (index % 2 === 1 ? part : this.prose(part)))
      .join("");
    const state = convertMarkdownToLexical({
      editorConfig: this.editorConfig,
      markdown: prepared,
    });
    const children: LexicalNode[] = state.root.children;
    // SAFETY: the swapped-in nodes are upload, block and inlineBlock nodes
    // of blocks the editor config declares; every other node is kept.
    state.root.children = children.flatMap((child) =>
      this.restore(child),
    ) as typeof state.root.children;
    return state;
  }

  private fontSamples(markdown: string): string {
    return markdown.replace(FONT_SAMPLE, (_, family: string, inner: string) =>
      this.block({
        type: "block",
        version: 2,
        fields: {
          id: randomUUID(),
          blockName: "",
          blockType: "fontSample",
          family: family.trim(),
          stylesheet: this.stylesheet,
          body: new Converter(this.files, this.editorConfig, undefined).convert(
            inner,
          ),
        },
      }),
    );
  }

  /** Markdown outside code fences, with the site's conventions marked. */
  private prose(text: string): string {
    return text
      .replace(/^<link\b[^>]*>[ \t]*$\n?/gm, "")
      .replace(/<kbd>([^<]+)<\/kbd>/g, (_, keys: string) =>
        marker("kbd", encodeURIComponent(keys)),
      )
      .split(/\n[ \t]*\n/)
      .map((paragraph) => this.paragraph(paragraph))
      .join("\n\n")
      .replace(IMAGE, (whole, _alt, id: string) => {
        const media = this.files.ids.get(id);
        return media ? marker("logo", media) : whole;
      });
  }

  /** A paragraph of only pictures/videos becomes an image or a gallery. */
  private paragraph(paragraph: string): string {
    const lines = paragraph.split("\n").filter((line) => line.trim());
    const parsed = lines.map((line) => this.items(line));
    const labelled = lines.length > 1 && parsed[0] === null;
    const rows = labelled ? parsed.slice(1) : parsed;
    if (rows.length === 0 || rows.some((row) => row === null)) return paragraph;
    const items = rows.flatMap((row) => row ?? []);
    const only = items[0];
    if (!labelled && items.length === 1 && only?.kind === "picture") {
      return this.block({
        type: "upload",
        version: 3,
        fields: { caption: only.caption, size: only.size },
        relationTo: "media",
        value: only.image,
      });
    }
    return this.block({
      type: "block",
      version: 2,
      fields: {
        id: randomUUID(),
        blockName: "",
        blockType: "gallery",
        label: labelled ? lines[0]?.trim() : undefined,
        items,
      },
    });
  }

  /** The pictures and videos of a line, or null when it has anything else
   * (text, a logo). */
  private items(line: string): Item[] | null {
    const found: [number, Item][] = [];
    let rest = line.replace(
      YOUTUBE,
      (whole, label: string, url: string, at: number) => {
        const poster = [...label.matchAll(IMAGE)][0];
        found.push([
          at,
          {
            id: randomUUID(),
            kind: "video",
            youtube: url,
            image: poster ? this.files.ids.get(poster[2] ?? "") : undefined,
            caption: (poster ? poster[1] : label)?.replace(/^▶\s*/, ""),
            size: "normal",
          },
        ]);
        return " ".repeat(whole.length);
      },
    );
    rest = rest.replace(
      IMAGE,
      (
        whole,
        alt: string,
        id: string,
        title: string | undefined,
        at: number,
      ) => {
        const image = this.files.ids.get(id);
        if (!image || this.files.logos.has(id)) return whole;
        if (alt.trim() && !this.files.alts.has(image)) {
          this.files.alts.set(image, alt.trim());
        }
        found.push([
          at,
          { id: randomUUID(), kind: "picture", image, ...titleParts(title) },
        ]);
        return " ".repeat(whole.length);
      },
    );
    if (found.length === 0 || rest.trim()) return null;
    return found.sort(([a], [b]) => a - b).map(([, item]) => item);
  }

  private block(node: LexicalNode): string {
    this.nodes.push(node);
    return `\n\n${marker("block", this.nodes.length - 1)}\n\n`;
  }

  /** Swap markers back for their nodes, and tidy code block languages. */
  private restore(node: LexicalNode): LexicalNode[] {
    const only = node.children?.length === 1 ? node.children[0] : undefined;
    const whole = only?.text?.trim().match(new RegExp(`^${MARKER.source}$`));
    if (node.type === "paragraph" && whole?.[1] === "block") {
      const saved = this.nodes[Number(whole[2])];
      return saved ? [saved] : [];
    }
    if (isCodeBlock(node)) {
      const language = node.fields.language ?? "";
      node.fields.language = LANGUAGES.has(language) ? language : "plaintext";
    }
    if (node.children) {
      node.children = node.children.flatMap((child) => this.restore(child));
    }
    if (node.type !== "text" || !node.text || !MARKER.test(node.text)) {
      return [node];
    }
    return node.text
      .split(new RegExp(MARKER.source, "g"))
      .flatMap((part, index, parts): LexicalNode[] => {
        if (index % 3 === 0) return part ? [{ ...node, text: part }] : [];
        if (index % 3 === 2) return [];
        const value = parts[index + 1] ?? "";
        const fields =
          part === "kbd"
            ? { blockType: "kbd", keys: decodeURIComponent(value) }
            : { blockType: "logo", file: Number(value) };
        return [
          {
            type: "inlineBlock",
            version: 1,
            fields: { id: randomUUID(), blockName: "", ...fields },
          },
        ];
      });
  }
}

interface CodeFields {
  blockType: "Code";
  language?: string;
}

function isCodeBlock(
  node: LexicalNode,
): node is LexicalNode & { fields: CodeFields } {
  return (
    node.type === "block" &&
    node.fields !== undefined &&
    "blockType" in node.fields &&
    node.fields.blockType === "Code"
  );
}

export function markdownToLexical(
  markdown: string,
  files: Files,
  editorConfig: EditorConfig,
): EditorState {
  const stylesheet = STYLESHEET.exec(markdown)?.[1];
  return new Converter(files, editorConfig, stylesheet).convert(markdown);
}
