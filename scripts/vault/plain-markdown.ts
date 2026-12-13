// Plain text written as a note body that renders back to the same text,
// for a fave comment moved out of its `comment` property: the site drew the
// property as text and draws a body as Markdown (docs/vault-content.md).

import { renderVaultHtml } from "../../src/lib/vault/markdown";

/** Nothing resolves: plain text has no embeds or links to notes. */
const NO_CONTEXT = {
  media: () => undefined,
  note: () => undefined,
  isScene: () => false,
  warn: () => {},
};

const NAMED = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
]);

/** The character references rehype writes in text. */
function decode(html: string): string {
  return html.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, ref: string) => {
    if (ref.startsWith("#x") || ref.startsWith("#X"))
      return String.fromCodePoint(Number.parseInt(ref.slice(2), 16));
    if (ref.startsWith("#")) return String.fromCodePoint(Number(ref.slice(1)));
    return NAMED.get(ref) ?? whole;
  });
}

/** The text `markdown` renders to when that is one paragraph of text only
 * (spaces collapsed), else undefined. */
export function renderedText(markdown: string): string | undefined {
  const { html, math } = renderVaultHtml(markdown, NO_CONTEXT);
  const inner = /^<p>([^<]*)<\/p>$/.exec(html.trim())?.[1];
  return math || inner === undefined ? undefined : flat(decode(inner));
}

function flat(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function rendersAs(markdown: string, text: string): boolean {
  return renderedText(markdown) === flat(text);
}

// Punctuation Markdown or the vault syntax may read: emphasis, code, links,
// embeds, HTML, headings, lists, quotes, tables, math, {age}, entities.
const SYNTAX =
  /[\\`*_[\]<>#|~${}]|&(?=#?\w+;)|!(?=\[)|^(\s*)([-+]|\d+[.)])(?=\s)/gm;

/** `text` as Markdown that renders to the same text: as is when it already
 * does, else with its syntax escaped. Undefined when neither does. */
export function plainTextAsMarkdown(text: string): string | undefined {
  const trimmed = text.trim();
  if (rendersAs(trimmed, trimmed)) return trimmed;
  const escaped = trimmed.replace(SYNTAX, (match, indent?: string) =>
    indent === undefined
      ? `\\${match}`
      : `${indent}${match.slice(indent.length, -1)}\\${match.slice(-1)}`,
  );
  if (rendersAs(escaped, trimmed)) return escaped;
  return undefined;
}
