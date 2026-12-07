import { contentCollection } from "../content";
import { CHECK_CELL, hidden, row, slug, upload } from "../fields";

const topLevelOnly = (data: Partial<{ parent: unknown }>) => !data?.parent;

export const Uses = contentCollection(
  {
    slug: "uses",
    labels: { singular: "Use", plural: "Uses" },
    orderable: true,
    admin: {
      group: "Lists",
      useAsTitle: "name",
      defaultColumns: ["logo", "name", "parent", "description", "hidden"],
      listSearchableFields: ["name", "slug", "description"],
      groupBy: true,
      pagination: { defaultLimit: 50 },
      components: { beforeListTable: ["/components/UsesTree"] },
      description: "The /uses tree. parent nests a row under another.",
    },
    fields: [
      { name: "name", type: "text", required: true },
      slug("name"),
      row(
        {
          name: "parent",
          type: "relationship",
          relationTo: "uses",
          index: true,
          admin: {
            description:
              "The item this sits under. Empty for a top-level item.",
          },
        },
        upload("logo", "From the Logos folder."),
      ),
      row(
        {
          name: "section",
          type: "text",
          index: true,
          admin: {
            description: "Top-level items only, e.g. Apps/Programs.",
            condition: topLevelOnly,
          },
        },
        {
          name: "subsection",
          type: "text",
          admin: { condition: topLevelOnly },
        },
      ),
      row({ name: "url", type: "text" }, { name: "description", type: "text" }),
      {
        name: "children",
        type: "join",
        collection: "uses",
        on: "parent",
        defaultSort: "_order",
        admin: { defaultColumns: ["name", "url"] },
      },
      {
        name: "referral",
        type: "checkbox",
        defaultValue: false,
        admin: { components: CHECK_CELL, position: "sidebar" },
      },
      hidden(),
    ],
  },
  { drafts: false },
);
