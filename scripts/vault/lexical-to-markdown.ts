// Payload's Lexical rich text as vault Markdown (docs/vault-content.md),
// for the one-off migration. Built as mdast and written with
// mdast-util-to-markdown, so ordinary text is escaped where it would read
// as Markdown; the vault's own constructs are written out as raw text.

import type {
  BlockContent,
  Html,
  List,
  ListItem,
  PhrasingContent,
  Table,
} from "mdast";
import { toMarkdown, type Options } from "mdast-util-to-markdown";

import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../../src/lib/json";
import {
  stateOf,
  type LexicalNode,
  type LexicalState,
} from "../../src/lib/cms/richtext";
import { TO_MARKDOWN_EXTENSIONS } from "../../src/lib/vault/conventions";

export interface SerializeContext {
  /** The vault file name of a media id. */
  mediaName(id: number): string | undefined;
  /** The note name of a post or CV entry, by collection and id. */
  noteName(collection: string, id: number): string | undefined;
  warn(message: string): void;
}

const OPTIONS: Options = {
  bullet: "-",
  emphasis: "*",
  strong: "*",
  rule: "-",
  fences: true,
  listItemIndent: "one",
  extensions: TO_MARKDOWN_EXTENSIONS,
};

const DEPTHS = [1, 2, 3, 4, 5, 6] as const;

/** Text inside a construct the serializer writes by hand (captions,
 * labels, titles): every character Markdown could read is escaped. */
export function escapeText(text: string): string {
  return text.replace(/[\\`*_[\]<>!{}$~|#&]/g, "\\$&");
}

function raw(value: string): Html {
  return { type: "html", value };
}

/** A relation's id: the id at depth 0, the document's at depth 1. */
function idOf(value: JsonValue | undefined): number | undefined {
  if (isJsonNumber(value)) return value;
  if (isJsonObject(value) && isJsonNumber(value.id)) return value.id;
  return undefined;
}

function str(value: JsonValue | undefined): string {
  if (isJsonString(value)) return value;
  if (isJsonNumber(value)) return String(value);
  return "";
}

const NO_FIELDS: JsonObject = {};

class Serializer {
  constructor(private readonly context: SerializeContext) {}

  markdown(nodes: LexicalNode[]): string {
    return toMarkdown({ type: "root", children: this.blocks(nodes) }, OPTIONS);
  }

  blocks(nodes: LexicalNode[] | undefined): BlockContent[] {
    return (nodes ?? []).flatMap((node) => this.block(node));
  }

  private embed(
    value: JsonValue | undefined,
    options: string[],
  ): string | undefined {
    const id = idOf(value);
    const name = id === undefined ? undefined : this.context.mediaName(id);
    if (!name) {
      this.context.warn(`media ${String(id)} has no file`);
      return undefined;
    }
    return `![[${[name, ...options].join("|")}]]`;
  }

  private block(node: LexicalNode): BlockContent[] {
    switch (node.type) {
      case "paragraph": {
        const children = this.inline(node.children);
        const text = children.some(
          (child) => child.type !== "text" || child.value.trim(),
        );
        return text ? [{ type: "paragraph", children }] : [];
      }
      case "heading": {
        const depth = DEPTHS.find((level) => node.tag === `h${level}`) ?? 2;
        return [
          { type: "heading", depth, children: this.inline(node.children) },
        ];
      }
      case "quote": {
        const children = node.children ?? [];
        const nested = children.some((child) =>
          ["paragraph", "list", "heading", "quote"].includes(child.type),
        );
        return [
          {
            type: "blockquote",
            children: nested
              ? this.blocks(children)
              : [{ type: "paragraph", children: this.inline(children) }],
          },
        ];
      }
      case "list":
        return [this.list(node)];
      case "horizontalrule":
        return [{ type: "thematicBreak" }];
      case "upload": {
        const fields = node.fields ?? NO_FIELDS;
        const size = str(fields.size);
        const embed = this.embed(
          node.value,
          size === "large" || size === "full" ? [size] : [],
        );
        const caption = str(fields.caption).trim();
        return embed
          ? [raw(caption ? `${embed} ${escapeText(caption)}` : embed)]
          : [];
      }
      case "block":
        return this.blockField(node.fields ?? NO_FIELDS);
      case "table":
        return [this.table(node)];
      default:
        return node.children
          ? [{ type: "paragraph", children: this.inline(node.children) }]
          : [];
    }
  }

  private list(node: LexicalNode): List {
    const items: ListItem[] = [];
    for (const item of node.children ?? []) {
      const children = item.children ?? [];
      const nested = children
        .filter((child) => child.type === "list")
        .map((child) => this.list(child));
      const own = children.filter((child) => child.type !== "list");
      const previous = items.at(-1);
      // Lexical nests a list in an item of its own after its parent item.
      if (own.length === 0 && nested.length > 0 && previous) {
        previous.children.push(...nested);
        continue;
      }
      const task =
        node.listType === "check" ? (item.checked ? "[x] " : "[ ] ") : "";
      const inline = this.inline(own);
      items.push({
        type: "listItem",
        spread: false,
        children: [
          {
            type: "paragraph",
            children: task
              ? [{ type: "text", value: task }, ...inline]
              : inline,
          },
          ...nested,
        ],
      });
    }
    const ordered = node.listType === "number";
    return {
      type: "list",
      ordered,
      start: ordered ? (node.start ?? 1) : undefined,
      spread: false,
      children: items,
    };
  }

  private blockField(fields: JsonObject): BlockContent[] {
    switch (fields.blockType) {
      case "Code": {
        const language = str(fields.language);
        return [
          {
            type: "code",
            lang: language && language !== "plaintext" ? language : null,
            value: str(fields.code),
          },
        ];
      }
      case "html":
        return [{ type: "code", lang: "html-embed", value: str(fields.html) }];
      case "math":
        return [{ type: "math", value: str(fields.latex).trim() }];
      case "gallery":
        return this.gallery(fields);
      case "details": {
        const body = stateOf(fields.body);
        const inner = new Serializer(this.context)
          .markdown(body?.root.children ?? [])
          .trimEnd();
        const lines = [
          `[!note]- ${escapeText(str(fields.summary).trim())}`,
          ...(inner ? inner.split("\n") : []),
        ];
        return [
          raw(lines.map((line) => (line ? `> ${line}` : ">")).join("\n")),
        ];
      }
      default:
        this.context.warn(
          `block ${str(fields.blockType)} has no Markdown form`,
        );
        return [];
    }
  }

  private gallery(fields: JsonObject): BlockContent[] {
    const lines: string[] = [];
    const items = Array.isArray(fields.items)
      ? fields.items.filter(isJsonObject)
      : [];
    for (const item of items) {
      const caption = str(item.caption).trim();
      if (item.kind === "video") {
        const url = str(item.youtube).trim();
        if (!url) continue;
        const poster =
          idOf(item.image) === undefined
            ? undefined
            : this.embed(item.image, []);
        const link = caption
          ? `[${escapeText(caption)}](<${url}>)`
          : `<${url}>`;
        lines.push(poster ? `${poster} ${link}` : link);
        continue;
      }
      const size = str(item.size);
      const embed = this.embed(
        item.image,
        size === "large" || size === "full" ? [size] : [],
      );
      if (embed)
        lines.push(caption ? `${embed} ${escapeText(caption)}` : embed);
    }
    if (!lines.length) return [];
    const label = str(fields.label).trim();
    const head = `[!gallery${fields.layout === "row" ? "|row" : ""}]${label ? ` ${escapeText(label)}` : ""}`;
    return [raw([head, ...lines].map((line) => `> ${line}`).join("\n"))];
  }

  private table(node: LexicalNode): Table {
    return {
      type: "table",
      children: (node.children ?? []).map((row) => ({
        type: "tableRow",
        children: (row.children ?? []).map((cell) => ({
          type: "tableCell",
          children: (cell.children ?? []).flatMap((part) =>
            this.inline(part.children ?? [part]),
          ),
        })),
      })),
    };
  }

  /** Inline nodes, with neighbouring texts of one format merged (Markdown
   * cannot write `**a****b**`). */
  inline(nodes: LexicalNode[] | undefined): PhrasingContent[] {
    const merged: LexicalNode[] = [];
    for (const node of nodes ?? []) {
      const last = merged.at(-1);
      if (
        node.type === "text" &&
        last?.type === "text" &&
        Number(last.format) === Number(node.format)
      ) {
        merged[merged.length - 1] = {
          ...last,
          text: (last.text ?? "") + (node.text ?? ""),
        };
      } else merged.push(node);
    }
    return merged.flatMap((node) => this.inlineNode(node));
  }

  private inlineNode(node: LexicalNode): PhrasingContent[] {
    switch (node.type) {
      case "text":
        return this.text(node);
      case "linebreak":
        return [{ type: "break" }];
      case "tab":
        return [{ type: "text", value: "\t" }];
      case "link":
      case "autolink":
        return this.link(node);
      case "inlineBlock": {
        const fields = node.fields ?? NO_FIELDS;
        if (fields.blockType === "logo") {
          const embed = this.embed(fields.file, ["logo"]);
          return embed
            ? [{ type: "wikiLink", embed: true, value: embed.slice(3, -2) }]
            : [];
        }
        if (fields.blockType === "kbd") {
          return [
            raw("<kbd>"),
            { type: "text", value: str(fields.keys) },
            raw("</kbd>"),
          ];
        }
        if (fields.blockType === "age") return [{ type: "age" }];
        this.context.warn(
          `inline block ${str(fields.blockType)} has no Markdown form`,
        );
        return [];
      }
      default:
        return this.inline(node.children);
    }
  }

  private text(node: LexicalNode): PhrasingContent[] {
    const format = Number(node.format) || 0;
    const value = node.text ?? "";
    if (!value) return [];
    let content: PhrasingContent[] =
      format & 16 ? [{ type: "inlineCode", value }] : [{ type: "text", value }];
    if (format & 1) content = [{ type: "strong", children: content }];
    if (format & 2) content = [{ type: "emphasis", children: content }];
    if (format & 4) content = [{ type: "delete", children: content }];
    for (const [flag, tag] of [
      [8, "u"],
      [32, "sub"],
      [64, "sup"],
    ] as const) {
      if (format & flag) {
        content = [raw(`<${tag}>`), ...content, raw(`</${tag}>`)];
      }
    }
    return content;
  }

  private link(node: LexicalNode): PhrasingContent[] {
    const fields = node.fields ?? NO_FIELDS;
    const children = this.inline(node.children);
    const scene = str(fields.scene);
    const title = scene ? `scene:${scene}` : null;
    const doc = fields.doc;
    if (
      fields.linkType === "internal" &&
      isJsonObject(doc) &&
      isJsonString(doc.relationTo)
    ) {
      const id = idOf(doc.value);
      const name =
        id === undefined
          ? undefined
          : this.context.noteName(doc.relationTo, id);
      if (name) {
        const text = children
          .map((child) => (child.type === "text" ? child.value : ""))
          .join("");
        const plain = children.every((child) => child.type === "text");
        if (plain && !title && !/[[\]|]/.test(text)) {
          return [
            {
              type: "wikiLink",
              embed: false,
              value: text === name ? name : `${name}|${text}`,
            },
          ];
        }
        return [{ type: "link", url: `${name}.md`, title, children }];
      }
      this.context.warn(
        `internal link to ${doc.relationTo} ${String(id)} has no note`,
      );
    }
    return [{ type: "link", url: str(fields.url).trim(), title, children }];
  }
}

/** A Lexical editor state as vault Markdown. */
export function lexicalToMarkdown(
  state: LexicalState | null,
  context: SerializeContext,
): string {
  if (!state) return "";
  return new Serializer(context).markdown(state.root.children ?? []);
}
