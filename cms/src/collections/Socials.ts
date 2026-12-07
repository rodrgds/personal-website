import { contentCollection } from "../content";
import { CHECK_CELL, row, slug, upload } from "../fields";

export const Socials = contentCollection(
  {
    slug: "socials",
    orderable: true,
    admin: {
      group: "Lists",
      useAsTitle: "label",
      defaultColumns: ["logo", "label", "handle", "primary"],
      description: "Accounts. Primary ones show on the home page.",
    },
    fields: [
      { name: "label", type: "text", required: true },
      slug("label"),
      row(
        { name: "handle", type: "text", required: true },
        { name: "url", type: "text", required: true },
      ),
      row(upload("logo"), {
        name: "primary",
        type: "checkbox",
        defaultValue: false,
        admin: {
          components: CHECK_CELL,
          description: 'Shown in the footer; the rest go under "more".',
        },
      }),
    ],
  },
  { drafts: false },
);
