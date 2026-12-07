import type { CollectionConfig } from "payload";

import { row, slug, upload } from "../fields";

export const Socials: CollectionConfig = {
  slug: "socials",
  orderable: true,
  admin: {
    group: "Content",
    useAsTitle: "label",
    defaultColumns: ["logo", "label", "handle", "primary"],
    description: "Accounts. Primary ones show on the home page.",
  },
  fields: [
    row({ name: "label", type: "text", required: true }, slug()),
    row(
      { name: "handle", type: "text", required: true },
      { name: "url", type: "text", required: true },
    ),
    row(upload("logo"), {
      name: "primary",
      type: "checkbox",
      defaultValue: false,
      admin: { description: 'Shown in the footer; the rest go under "more".' },
    }),
  ],
};
