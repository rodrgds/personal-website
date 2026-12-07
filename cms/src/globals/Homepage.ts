import type { GlobalConfig } from "payload";

import { row, upload } from "../fields";

export const Homepage: GlobalConfig = {
  slug: "homepage",
  admin: {
    group: "Writing",
    description:
      "The home page: name, photo, the short bio and the long one under it.",
  },
  versions: { drafts: true, max: 20 },
  fields: [
    {
      // Unnamed tabs only group the form; the fields stay top level.
      type: "tabs",
      tabs: [
        {
          label: "Intro",
          fields: [
            { name: "title", type: "text", required: true },
            row(upload("image"), { name: "imageAlt", type: "text" }),
            { name: "bio", type: "richText", required: true },
            { name: "writingsHeading", type: "text", defaultValue: "Writings" },
          ],
        },
        {
          label: "About",
          description:
            'The long bio: "read more" opens it under the short one (also rgo.pt/about).',
          fields: [{ name: "about", type: "richText" }],
        },
      ],
    },
  ],
};
