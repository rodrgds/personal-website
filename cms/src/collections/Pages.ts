import type { CollectionConfig } from "payload";

import { row, slug, upload } from "../fields";

export const Pages: CollectionConfig = {
  slug: "pages",
  admin: {
    group: "Writing",
    useAsTitle: "title",
    defaultColumns: ["title", "slug", "_status", "updatedAt"],
    description: "Prose pages such as /about.",
  },
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 50 },
  fields: [
    row(slug(), { name: "title", type: "text", required: true }),
    { name: "description", type: "textarea" },
    { name: "body", type: "richText", required: true },
    row(upload("image", "Optional picture above the text."), {
      name: "imageAlt",
      type: "text",
    }),
    { name: "imageCaption", type: "text" },
  ],
};
