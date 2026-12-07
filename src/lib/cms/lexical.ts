import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../json";

/**
 * Payload's rich text (Lexical JSON) as the site's Markdown dialect, so
 * bodies keep rendering through src/lib/cms/markdown.ts. The inverse of
 * cms/scripts/markdown.ts.
 *
 * Media are written as `/media/<payload id>`. Read the document with
 * `depth=1` so internal links and pictures arrive populated; an internal
 * link whose target is only an id needs the `resolveLink` argument.
 */

/** The parts of a Lexical editor state this reads. */
export interface LexicalNode {
  type: string;
  version?: number;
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

/** A link target as the relationship holds it: an id or a populated doc. */
export type LinkTarget = string | number | JsonObject;

/** A path for an internal link target, or undefined when it has none. */
export type LinkResolver = (
  relationTo: string,
  value: LinkTarget,
) => string | undefined;

const NO_FIELDS: JsonObject = {};

function fieldsOf(node: LexicalNode): JsonObject {
  return node.fields ?? NO_FIELDS;
}

function str(value: JsonValue): string {
  if (isJsonString(value)) return value;
  if (isJsonNumber(value)) return String(value);
  return "";
}

function isLexicalState(value: JsonValue): value is JsonObject & LexicalState {
  return isJsonObject(value) && isJsonObject(value.root);
}

/** A nested editor state (a block's body field). */
function stateOf(value: JsonValue): LexicalState | undefined {
  return isLexicalState(value) ? value : undefined;
}

/** The id of a relation held as an id or as a populated document. */
function relationId(value: JsonValue): string {
  return isJsonObject(value) ? str(value.id) : str(value);
}

function mediaPath(value: JsonValue): string {
  const id = relationId(value);
  return id ? `/media/${id}` : "";
}

const FORMAT = {
  bold: 1,
  italic: 2,
  strike: 4,
  code: 16,
  sub: 32,
  sup: 64,
};

/** Format flags in the order they are opened, with their Markdown marks. */
const MARKS: [number, string, string][] = [
  [FORMAT.bold, "**", "**"],
  [FORMAT.italic, "*", "*"],
  [FORMAT.strike, "~~", "~~"],
  [FORMAT.sub, "<sub>", "</sub>"],
  [FORMAT.sup, "<sup>", "</sup>"],
];

function formatOf(node: LexicalNode): number {
  return Number(node.format) || 0;
}

/** Backslash-escape what Markdown would read as syntax inside prose. */
function escapeText(text: string): string {
  return text
    .replace(/[\\`*_[\]~]/g, "\\$&")
    .replace(/^(\s*)([#>+-])(?=\s|$)/gm, "$1\\$2")
    .replace(/^(\s*\d+)([.)])(?=\s|$)/gm, "$1\\$2");
}

function codeSpan(text: string): string {
  const longest = Math.max(
    0,
    ...[...text.matchAll(/`+/g)].map((m) => m[0].length),
  );
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

function destination(url: string): string {
  return /[\s()<>]/.test(url)
    ? `<${url.replace(/[<>]/g, encodeURIComponent)}>`
    : url;
}

class Serializer {
  /** Google Fonts stylesheets the font samples ask for, hoisted to the top. */
  readonly stylesheets = new Set<string>();

  constructor(private readonly resolveLink: LinkResolver | undefined) {}

  blocks(nodes: LexicalNode[] | undefined): string {
    return (nodes ?? [])
      .map((node) => this.block(node))
      .filter((text) => text.trim())
      .join("\n\n");
  }

  private block(node: LexicalNode): string {
    switch (node.type) {
      case "paragraph":
        return this.inline(node.children);
      case "heading": {
        const level = Number((node.tag ?? "").slice(1)) || 1;
        return `${"#".repeat(level)} ${this.inline(node.children).replace(/\n/g, " ")}`;
      }
      case "quote":
        return this.quote(node);
      case "list":
        return this.list(node);
      case "horizontalrule":
        return "---";
      case "upload":
        return this.upload(node);
      case "block":
        return this.blockField(node);
      case "table":
        return this.table(node);
      default:
        // Unknown block types keep their text rather than vanish.
        return node.children ? this.inline(node.children) : "";
    }
  }

  private quote(node: LexicalNode): string {
    const children = node.children ?? [];
    const inner = children.some((child) =>
      ["paragraph", "list", "heading", "quote"].includes(child.type),
    )
      ? this.blocks(children)
      : this.inline(children);
    return inner
      .split("\n")
      .map((line) => (line ? `> ${line}` : ">"))
      .join("\n");
  }

  private list(node: LexicalNode, depth = 0): string {
    const type = node.listType;
    const start = node.start ?? 1;
    let number = start;
    const lines: string[] = [];
    for (const item of node.children ?? []) {
      const nested = (item.children ?? []).filter((c) => c.type === "list");
      const own = (item.children ?? []).filter((c) => c.type !== "list");
      const bullet = type === "number" ? `${number}.` : "-";
      // A listitem that only holds a list continues the previous item.
      if (own.length === 0 && nested.length > 0) {
        const pad = " ".repeat(
          type === "number" ? String(number - 1).length + 2 : 2,
        );
        for (const inner of nested) {
          lines.push(this.list(inner, depth + 1).replace(/^/gm, pad));
        }
        continue;
      }
      number += 1;
      const task = type === "check" ? (item.checked ? "[x] " : "[ ] ") : "";
      const text = this.inline(own).replace(
        /\n/g,
        `\n${" ".repeat(bullet.length + 1)}`,
      );
      lines.push(`${bullet} ${task}${text}`);
      const pad = " ".repeat(bullet.length + 1);
      for (const inner of nested) {
        lines.push(this.list(inner, depth + 1).replace(/^/gm, pad));
      }
    }
    return lines.join("\n");
  }

  /** The `"size: caption"` title the renderer reads. */
  private title(size: JsonValue, caption: JsonValue): string {
    const named = size === "large" || size === "full" ? size : "";
    const text = str(caption).trim();
    const title = named && text ? `${named}: ${text}` : named || text;
    return title ? ` "${title.replace(/"/g, '\\"')}"` : "";
  }

  private picture(
    media: JsonValue,
    size: JsonValue,
    caption: JsonValue,
  ): string {
    const alt = isJsonObject(media) ? str(media.alt) : "";
    const label = alt.replace(/[[\]\\]/g, "\\$&");
    return `![${label}](${mediaPath(media)}${this.title(size, caption)})`;
  }

  private upload(node: LexicalNode): string {
    const fields = fieldsOf(node);
    return this.picture(node.value, fields.size, fields.caption);
  }

  private blockField(node: LexicalNode): string {
    const fields = fieldsOf(node);
    switch (fields.blockType) {
      case "Code": {
        const code = str(fields.code);
        const language = str(fields.language);
        const longest = Math.max(
          0,
          ...[...code.matchAll(/^`{3,}/gm)].map((m) => m[0].length),
        );
        const fence = "`".repeat(Math.max(3, longest + 1));
        return `${fence}${language === "plaintext" ? "" : language}\n${code}\n${fence}`;
      }
      case "gallery":
        return this.gallery(fields);
      case "details":
        return `<details>\n<summary>${str(fields.summary)}</summary>\n\n${this.nested(fields.body)}\n\n</details>`;
      case "fontSample":
        return this.fontSample(fields);
      case "math":
        return `$$\n${str(fields.latex).trim()}\n$$`;
      default:
        return "";
    }
  }

  private nested(value: JsonValue): string {
    return this.blocks(stateOf(value)?.root.children);
  }

  private gallery(fields: JsonObject): string {
    const items = Array.isArray(fields.items) ? fields.items : [];
    const rows = items.filter(isJsonObject).map((item) => {
      if (item.kind === "video") {
        const url = str(item.youtube);
        const caption = str(item.caption);
        if (item.image) {
          return `[![${caption}](${mediaPath(item.image)})](${url})`;
        }
        return `[${caption || url}](${url})`;
      }
      return this.picture(item.image, item.size, item.caption);
    });
    const label = str(fields.label).trim();
    return [...(label ? [label] : []), ...rows].join("\n");
  }

  private fontSample(fields: JsonObject): string {
    const family = str(fields.family);
    const stylesheet = str(fields.stylesheet);
    if (stylesheet) this.stylesheets.add(stylesheet);
    return `<div style="font-family: ${family}">\n\n${this.nested(fields.body)}\n\n</div>`;
  }

  private table(node: LexicalNode): string {
    const rows = (node.children ?? []).map((row) =>
      (row.children ?? []).map((cell) =>
        this.blocks(cell.children).replace(/\n+/g, " ").replace(/\|/g, "\\|"),
      ),
    );
    const [head = [], ...body] = rows;
    const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
    return [line(head), line(head.map(() => "---")), ...body.map(line)].join(
      "\n",
    );
  }

  inline(nodes: LexicalNode[] | undefined): string {
    let out = "";
    let open: [number, string, string][] = [];
    const close = (keep: number) => {
      // Close from the innermost mark down to the first one to drop.
      const closing = open.slice(keep).reverse();
      if (closing.length === 0) return;
      const trailing = /\s+$/.exec(out)?.[0] ?? "";
      out = out.slice(0, out.length - trailing.length);
      out += closing.map(([, , end]) => end).join("") + trailing;
      open = open.slice(0, keep);
    };
    for (const node of nodes ?? []) {
      if (node.type !== "text") {
        close(0);
        out += this.inlineNode(node);
        continue;
      }
      const text = node.text ?? "";
      const format = formatOf(node);
      const wanted = MARKS.filter(([flag]) => format & flag);
      let common = 0;
      while (
        common < open.length &&
        common < wanted.length &&
        open[common]?.[0] === wanted[common]?.[0]
      ) {
        common += 1;
      }
      close(common);
      const leading = /^\s+/.exec(text)?.[0] ?? "";
      const body = text.slice(leading.length);
      const fresh = wanted.slice(common);
      if (body === "" && fresh.length > 0) {
        out += text;
        continue;
      }
      out += leading + fresh.map(([, start]) => start).join("");
      open = wanted;
      out += format & FORMAT.code ? codeSpan(body) : escapeText(body);
    }
    close(0);
    return out;
  }

  private inlineNode(node: LexicalNode): string {
    switch (node.type) {
      case "linebreak":
        return "\n";
      case "tab":
        return "    ";
      case "link":
        return this.link(node);
      case "autolink": {
        const url = str(fieldsOf(node).url);
        return `<${url}>`;
      }
      case "inlineBlock": {
        const fields = fieldsOf(node);
        if (fields.blockType === "logo")
          return `![](${mediaPath(fields.file)})`;
        if (fields.blockType === "kbd") return `<kbd>${str(fields.keys)}</kbd>`;
        return "";
      }
      default:
        return this.inline(node.children);
    }
  }

  private link(node: LexicalNode): string {
    const fields = fieldsOf(node);
    const url = this.href(fields);
    const text = this.inline(node.children);
    return url ? `[${text}](${destination(url)})` : text;
  }

  private href(fields: JsonObject): string {
    if (fields.linkType !== "internal") return str(fields.url);
    const doc = fields.doc;
    if (!isJsonObject(doc)) return str(fields.url);
    const relationTo = str(doc.relationTo);
    const value = doc.value;
    if (isJsonString(value) || isJsonNumber(value) || isJsonObject(value)) {
      const resolved = this.resolveLink?.(relationTo, value);
      if (resolved) return resolved;
      const slug = isJsonObject(value) ? str(value.slug) : "";
      if (slug) return defaultPath(relationTo, slug);
    }
    return str(fields.url);
  }
}

/** Where the site routes a collection's documents. */
function defaultPath(relationTo: string, slug: string): string {
  if (relationTo === "posts") return `/posts/${slug}`;
  if (relationTo === "cv-entries") return `/cv/${slug}`;
  return `/${slug}`;
}

const PRECONNECT = [
  '<link rel="preconnect" href="https://fonts.googleapis.com" />',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
];

export function lexicalToMarkdown(
  state: LexicalState | null | undefined,
  resolveLink?: LinkResolver,
): string {
  if (!state?.root) return "";
  const serializer = new Serializer(resolveLink);
  const body = serializer.blocks(state.root.children);
  const links = [...serializer.stylesheets].map(
    (href) => `<link href="${href}" rel="stylesheet" />`,
  );
  const head = links.length > 0 ? [...PRECONNECT, ...links].join("\n") : "";
  return `${head ? `${head}\n\n` : ""}${body}\n`;
}
