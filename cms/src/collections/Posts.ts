import type { CollectionConfig } from "payload";

import { CHECK_CELL, slug, tags, upload } from "../fields";

export const Posts: CollectionConfig = {
  slug: "posts",
  admin: {
    group: "Writing",
    useAsTitle: "title",
    defaultColumns: ["title", "publishedAt", "_status", "unlisted", "tags"],
    listSearchableFields: ["title", "slug", "description"],
    pagination: { defaultLimit: 25 },
    description: "Writings at /posts/<slug>. Only published posts show.",
  },
  defaultSort: "-publishedAt",
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 50 },
  fields: [
    { name: "title", type: "text", required: true },
    slug("The address: /posts/<slug>."),
    tags(),
    {
      name: "description",
      type: "textarea",
      required: true,
      admin: {
        description: "One or two sentences for the list, RSS and previews.",
      },
    },
    { name: "body", type: "richText", required: true },
    {
      name: "publishedAt",
      type: "date",
      required: true,
      index: true,
      defaultValue: () => new Date(),
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayOnly", displayFormat: "d MMM yyyy" },
        description: "The page shows the last save too, when it is later.",
      },
    },
    {
      name: "unlisted",
      type: "checkbox",
      defaultValue: false,
      admin: {
        components: CHECK_CELL,
        position: "sidebar",
        description: "Published but left out of lists; opens by link.",
      },
    },
    {
      name: "katex",
      type: "checkbox",
      defaultValue: false,
      admin: {
        components: CHECK_CELL,
        position: "sidebar",
        description: "Turn on for $math$.",
      },
    },
    upload("coverImage", undefined, "sidebar"),
  ],
};
