import {
  BlocksFeature,
  CodeBlock,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import type { Block, SelectField } from "payload";

// Blocks for the rich text editor. Each mirrors something the site's
// Markdown renderer (src/lib/cms/markdown.ts) already draws, so a body
// written here can render the same way.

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

/** The editor inside a block (a collapsible, a font sample): text, lists,
 * links, code, galleries, logos and keys, without nesting blocks again. */
const nestedEditor = () =>
  lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({ blocks: [Code, Gallery], inlineBlocks: [Logo, Kbd] }),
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
      admin: { initCollapsed: false },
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

/** Text set in a web font, for posts about type (fonts-i-use). */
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
            description: "Google Fonts CSS link that loads it.",
          },
        },
      ],
    },
    { name: "body", type: "richText", required: true, editor: nestedEditor() },
  ],
};

/** LaTeX shown as a display formula (posts with KaTeX on). */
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
