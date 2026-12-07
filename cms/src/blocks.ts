import {
  BlocksFeature,
  CodeBlock,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import type { Block, SelectField } from "payload";

// Blocks for the rich text editor. The site draws each one
// (src/lib/cms/richtext.ts); a new block needs a case there.

export const CODE_LANGUAGES = {
  ts: "TypeScript",
  js: "JavaScript",
  sh: "Shell",
  bash: "Bash",
  nix: "Nix",
  sql: "SQL",
  json: "JSON",
  css: "CSS",
  html: "HTML",
  py: "Python",
  rust: "Rust",
  c: "C",
  plaintext: "Plain text",
};

/** Picture sizes the site's galleries and figures know. */
const SIZE_OPTIONS = [
  { label: "Normal", value: "normal" },
  { label: "Large", value: "large" },
  { label: "Full width", value: "full" },
];

export const size: SelectField = {
  name: "size",
  type: "select",
  defaultValue: "normal",
  options: SIZE_OPTIONS,
};

/** A fenced code block, highlighted on the site. */
export const Code: Block = CodeBlock({
  defaultLanguage: "plaintext",
  languages: CODE_LANGUAGES,
  fieldOverrides: { admin: { disableBlockName: true } },
});

/** A logo in a line of text, sized and toned like the site's. */
export const Logo: Block = {
  slug: "logo",
  labels: { singular: "Logo", plural: "Logos" },
  admin: { components: { Label: "/components/LogoLabel" } },
  fields: [
    { name: "file", type: "upload", relationTo: "media", required: true },
  ],
};

/** The live age in the long bio: years since birth, counting up while it
 * is open (src/lib/home.ts). */
export const Age: Block = {
  slug: "age",
  labels: { singular: "Age", plural: "Ages" },
  admin: { components: { Label: "/components/AgeLabel" } },
  fields: [],
};

/** A key or shortcut, drawn as <kbd>. */
export const Kbd: Block = {
  slug: "kbd",
  labels: { singular: "Key", plural: "Keys" },
  admin: { components: { Label: "/components/KbdLabel" } },
  fields: [
    {
      name: "keys",
      type: "text",
      required: true,
      admin: { placeholder: "Super" },
    },
  ],
};

export const INLINE_BLOCKS = [Logo, Kbd, Age];

/** The editor inside a collapsible: text, lists, links, code, galleries
 * and the inline blocks, without nesting collapsibles again. */
const nestedEditor = () =>
  lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({
        blocks: [Code, Gallery, Html],
        inlineBlocks: INLINE_BLOCKS,
      }),
    ],
  });

/** A row of pictures and YouTube videos with an optional label, as the
 * site's Markdown galleries draw them. */
export const Gallery: Block = {
  slug: "gallery",
  labels: { singular: "Gallery", plural: "Galleries" },
  admin: { disableBlockName: true },
  fields: [
    {
      name: "label",
      type: "text",
      admin: { description: "Optional line above the pictures." },
    },
    {
      name: "items",
      type: "array",
      minRows: 1,
      labels: { singular: "Item", plural: "Items" },
      // A grid of closed tiles (custom.scss); a click opens one's fields.
      admin: {
        initCollapsed: true,
        className: "cms-gallery-items",
        components: { RowLabel: "/components/GalleryItemLabel" },
      },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "kind",
              type: "radio",
              defaultValue: "picture",
              options: ["picture", "video"],
              admin: { width: "30%", layout: "horizontal" },
            },
            { ...size, admin: { width: "30%" } },
            { name: "caption", type: "text", admin: { width: "40%" } },
          ],
        },
        {
          name: "image",
          type: "upload",
          relationTo: "media",
          admin: {
            condition: (_, sibling) => sibling?.kind !== "video",
            description: "For a video, the poster (optional).",
          },
        },
        {
          name: "youtube",
          type: "text",
          admin: {
            placeholder: "https://www.youtube.com/watch?v=…",
            condition: (_, sibling) => sibling?.kind === "video",
          },
        },
      ],
    },
  ],
};

/** A collapsed section (<details>) with a summary line. */
export const Details: Block = {
  slug: "details",
  labels: { singular: "Collapsible", plural: "Collapsibles" },
  admin: { disableBlockName: true },
  fields: [
    { name: "summary", type: "text", required: true },
    { name: "body", type: "richText", required: true, editor: nestedEditor() },
  ],
};

/** A section set in a font of its own, loading the font's stylesheet
 * (a post about fonts shows each in itself). */
export const FontSample: Block = {
  slug: "fontSample",
  labels: { singular: "Font sample", plural: "Font samples" },
  admin: { disableBlockName: true },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "family",
          type: "text",
          required: true,
          admin: { width: "40%", placeholder: "'Source Serif 4', serif" },
        },
        {
          name: "stylesheet",
          type: "text",
          admin: {
            width: "60%",
            placeholder: "https://fonts.googleapis.com/css2?family=…",
            description: "The CSS that loads the font, unless the site has it.",
          },
        },
      ],
    },
    { name: "body", type: "richText", required: true, editor: nestedEditor() },
  ],
};

/** Custom HTML, put in the page as written: demos, widgets, embeds and
 * anything the other blocks cannot draw. Scripts run. Only the admin can
 * write content, so it is trusted. */
export const Html: Block = {
  slug: "html",
  labels: { singular: "Custom HTML", plural: "Custom HTML" },
  admin: { disableBlockName: true },
  fields: [
    {
      name: "html",
      type: "code",
      required: true,
      admin: { language: "html" },
    },
  ],
};

/** LaTeX shown as a display formula; a page with one loads KaTeX. */
export const MathBlock: Block = {
  slug: "math",
  labels: { singular: "Math", plural: "Math" },
  admin: { disableBlockName: true },
  fields: [
    {
      name: "latex",
      type: "code",
      required: true,
      admin: { language: "latex" },
    },
  ],
};

/** Every block the editors offer; the site renders each. */
export const BLOCKS = [Code, Gallery, Details, FontSample, Html, MathBlock];
