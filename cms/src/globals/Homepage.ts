import type { GlobalConfig } from "payload";

import { row, upload } from "../fields";

// One form in page order: the short bio, then the long one "read more"
// opens under it. Tabs hid the long bio.
export const Homepage: GlobalConfig = {
  slug: "homepage",
  admin: {
    group: "Writing",
    description:
      "The home page: name, photo, the short bio and the long one under it.",
  },
  versions: { drafts: true, max: 20 },
  fields: [
    { name: "title", type: "text", required: true },
    row(upload("image"), { name: "imageAlt", type: "text" }),
    { name: "bio", type: "richText", required: true },
    {
      name: "about",
      label: "About (read more)",
      type: "richText",
      admin: {
        description:
          'The long bio: "read more" opens it under the short one (also rgo.pt/about and url.rgo.pt/about).',
      },
    },
    { name: "writingsHeading", type: "text", defaultValue: "Writings" },
  ],
};
