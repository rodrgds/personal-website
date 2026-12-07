import type { GlobalConfig } from "payload";

import { CONTENT_ACCESS, isAdmin } from "../access";
import { BREAKPOINTS, draftVersions, previewUrl } from "../content";
import { row, upload } from "../fields";
import { refreshAfterGlobalChange } from "../refresh";

// One form in page order: the short bio, then the long one "read more"
// opens under it. Tabs hid the long bio.
export const Homepage: GlobalConfig = {
  slug: "homepage",
  access: { read: CONTENT_ACCESS.read, readVersions: isAdmin, update: isAdmin },
  admin: {
    livePreview: {
      url: () => previewUrl({ kind: "homepage" }),
      breakpoints: BREAKPOINTS,
    },
    preview: () => previewUrl({ kind: "homepage" }),
    group: "Writing",
    description:
      "The home page: name, photo, the short bio and the long one under it.",
  },
  versions: { drafts: draftVersions.drafts, max: draftVersions.maxPerDoc },
  hooks: { afterChange: [refreshAfterGlobalChange] },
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
