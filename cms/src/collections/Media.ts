import type { CollectionConfig } from "payload";

/** Images and logos. Folders replace the Directus `Logos` folder. */
export const Media: CollectionConfig = {
  slug: "media",
  folders: true,
  admin: {
    group: "Files",
    defaultColumns: ["filename", "alt", "folder", "contrast"],
    listSearchableFields: ["filename", "alt"],
    pagination: { defaultLimit: 50 },
  },
  access: { read: () => true },
  upload: {
    staticDir: "media",
    focalPoint: true,
    imageSizes: [
      { name: "thumbnail", width: 400 },
      { name: "wide", width: 1600 },
    ],
    adminThumbnail: "thumbnail",
    mimeTypes: ["image/*", "video/*", "font/*", "application/pdf"],
  },
  fields: [
    { name: "alt", type: "text" },
    {
      name: "contrast",
      type: "select",
      options: [
        { label: "White (darkened on light pages)", value: "white" },
        { label: "Black (lightened on dark pages)", value: "black" },
        { label: "Monochrome", value: "monochrome" },
      ],
      admin: { description: "Logos only: how the site keeps it readable." },
    },
    {
      name: "darkVariant",
      type: "upload",
      relationTo: "media",
      admin: { description: "Logos only: the file shown in dark mode." },
    },
  ],
};
