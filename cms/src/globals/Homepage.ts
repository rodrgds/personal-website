import type { GlobalConfig } from "payload";

import { row, upload } from "../fields";

export const Homepage: GlobalConfig = {
  slug: "homepage",
  admin: {
    group: "Content",
    description: "The home page: name, photo and the short list under it.",
  },
  versions: { drafts: true, max: 20 },
  fields: [
    { name: "title", type: "text", required: true },
    row(upload("image"), { name: "imageAlt", type: "text" }),
    { name: "bio", type: "richText", required: true },
    { name: "writingsHeading", type: "text", defaultValue: "Writings" },
  ],
};
