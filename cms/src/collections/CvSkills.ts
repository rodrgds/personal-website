import { contentCollection } from "../content";
import { lines, slug } from "../fields";

export const CvSkills = contentCollection(
  {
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
      {
        name: "label",
        type: "text",
        required: true,
        admin: { description: "e.g. Languages." },
      },
      slug("label"),
      lines("items", "Skill", "In the order they read. Drag to reorder."),
    ],
  },
  { drafts: false },
);
