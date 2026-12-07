import type { CollectionConfig } from "payload";

import { lines, row, slug } from "../fields";

export const CvSkills: CollectionConfig = {
  slug: "cv-skills",
  labels: { singular: "CV skill line", plural: "CV skills" },
  orderable: true,
  admin: {
    group: "CV",
    useAsTitle: "label",
    defaultColumns: ["label", "items"],
    description: "The Skills lines at the end of the CV PDF, in this order.",
  },
  fields: [
    row(slug("Lowercase words joined by dashes."), {
      name: "label",
      type: "text",
      required: true,
      admin: { description: "e.g. Languages." },
    }),
    lines("items", "Skill", "In the order they read. Drag to reorder."),
  ],
};
