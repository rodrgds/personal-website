import { contentCollection } from "../content";

/** Images and logos. Folders replace the Directus `Logos` folder. */
export const Media = contentCollection(
  {
    slug: "media",
    folders: true,
    admin: {
      group: "Files",
      defaultColumns: ["filename", "alt", "folder", "contrast"],
      listSearchableFields: ["filename", "alt"],
      pagination: { defaultLimit: 50 },
    },
    // Public: pages show these through /media/<id>.
    access: { read: () => true },
    upload: {
      // MEDIA_DIR on the server (outside the checkout); ./media locally.
      staticDir: process.env.MEDIA_DIR ?? "media",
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
        name: "directusId",
        type: "text",
        index: true,
        admin: {
          readOnly: true,
          position: "sidebar",
          description: "Its id in Directus: old /media/<id> links still work.",
        },
      },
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
  },
  "none",
);
