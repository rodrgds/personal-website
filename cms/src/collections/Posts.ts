import { contentCollection } from "../content";
import { CHECK_CELL, slug, tags, upload } from "../fields";

export const Posts = contentCollection(
  {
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
    fields: [
      { name: "title", type: "text", required: true },
      slug("title"),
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
      upload("coverImage", undefined, "sidebar"),
    ],
  },
  { drafts: true, preview: "posts" },
);
