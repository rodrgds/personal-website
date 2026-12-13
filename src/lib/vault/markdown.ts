// A vault note's Markdown as the site's HTML: remark with the vault syntax,
// the conventions transform, then rehype. No Node or Astro imports, so the
// Obsidian plugin can render a preview with it too.

import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

import {
  remarkVault,
  remarkVaultSyntax,
  stripComments,
  withLeadVideo,
  type VaultContext,
  type VaultRenderState,
} from "./conventions";

export interface MarkdownRendered {
  html: string;
  math: boolean;
}

/** Markdown to HTML; `video` is a walkthrough to lead the first gallery. */
export function renderVaultHtml(
  markdown: string,
  context: VaultContext,
  options: { video?: string } = {},
): MarkdownRendered {
  const state: VaultRenderState = { math: false, galleries: 0 };
  const html = String(
    unified()
      .use(remarkParse)
      .use(remarkVaultSyntax)
      .use(remarkVault, { context, state })
      .use(remarkRehype, {
        allowDangerousHtml: true,
        handlers: {
          // Strikethrough as <s>, like the Lexical renderer.
          delete: (h, node) => ({
            type: "element",
            tagName: "s",
            properties: {},
            children: h.all(node),
          }),
        },
      })
      .use(rehypeStringify, { allowDangerousHtml: true })
      .processSync(stripComments(markdown)),
  );
  return {
    html: withLeadVideo(html, state.galleries, markdown, options.video),
    math: state.math,
  };
}
