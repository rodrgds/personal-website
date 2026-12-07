import type { Field } from "payload";

import { contentCollection } from "../content";

import {
  CHECK_CELL,
  hidden,
  lines,
  onlyFor,
  row,
  slug,
  tags,
  upload,
  withAdmin,
} from "../fields";

const kindOnly = (field: Field, ...kinds: string[]): Field =>
  withAdmin(field, { condition: onlyFor(...kinds) });

const text = (name: string, description?: string): Field => ({
  name,
  type: "text",
  admin: { description },
});

export const CvEntries = contentCollection(
  {
    slug: "cv-entries",
    labels: { singular: "CV entry", plural: "CV entries" },
    admin: {
      group: "CV",
      useAsTitle: "name",
      defaultColumns: [
        "logo",
        "name",
        "kind",
        "role",
        "startDate",
        "endDate",
        "featured",
        "hidden",
      ],
      groupBy: true,
      pagination: { defaultLimit: 50 },
      listSearchableFields: ["name", "slug", "org", "role"],
      description:
        "Every CV entry. /cv, /cv/<slug> and the PDF read from here.",
    },
    defaultSort: "-startDate",
    fields: [
      row({
        name: "kind",
        type: "select",
        required: true,
        index: true,
        options: [
          "experience",
          "project",
          "education",
          "certification",
          "honor",
        ],
        admin: {
          description: "Pick this first: the form shows what that kind uses.",
        },
      }),
      slug("name"),
      row(
        {
          name: "name",
          type: "text",
          required: true,
          admin: {
            description: "Company, project, school, certificate or award.",
          },
        },
        text("short", "A shorter name for crowded rows."),
      ),
      kindOnly(text("tagline", "One line on what it is."), "project"),
      kindOnly(text("blurb", "A few words for the /cv list."), "project"),
      row(
        kindOnly(
          text("role", "Job title, degree, or your role on the project."),
          "experience",
          "project",
          "education",
        ),
        kindOnly(text("area", "Field of study."), "education"),
        kindOnly(text("org", "Who issued it."), "certification", "honor"),
        kindOnly(
          text("orgShort", "Short company or issuer name."),
          "experience",
          "certification",
          "honor",
        ),
      ),
      row(
        kindOnly(
          {
            name: "employmentType",
            type: "select",
            options: [
              "full-time",
              "part-time",
              "internship",
              "freelance",
              "contract",
              "volunteer",
            ],
          },
          "experience",
        ),
        kindOnly(
          {
            name: "category",
            type: "select",
            options: ["personal", "university"],
          },
          "project",
        ),
        kindOnly(
          {
            name: "status",
            type: "select",
            options: ["active", "wip", "paused", "archived"],
            admin: { description: 'Paused projects leave "now".' },
          },
          "project",
        ),
        kindOnly(text("location"), "experience", "education"),
      ),
      row(
        {
          name: "startDate",
          type: "date",
          required: true,
          admin: {
            date: { pickerAppearance: "monthOnly", displayFormat: "MMM yyyy" },
            description: "The date itself for certificates and awards.",
          },
        },
        {
          name: "endDate",
          type: "date",
          admin: {
            date: { pickerAppearance: "monthOnly", displayFormat: "MMM yyyy" },
            description: "Empty while it is still going.",
            condition: (data) => data?.kind !== "honor",
          },
        },
      ),
      row(
        kindOnly(text("grade"), "education"),
        kindOnly(text("gradeNote"), "education"),
        kindOnly(
          text("association", "The school or team it was with."),
          "honor",
        ),
      ),
      row(
        text("url", "Site, credential or news link."),
        kindOnly(text("repo", "Only for public repositories."), "project"),
        kindOnly(text("demoVideo"), "project"),
      ),
      row(
        upload("logo", "From the Logos folder."),
        kindOnly({ name: "logoSize", type: "number" }, "project"),
      ),
      row(
        upload("image"),
        kindOnly(
          upload(
            "cover",
            "The peek picture. Defaults to the body's first image.",
          ),
          "project",
        ),
      ),
      lines("bullets", "Bullet", "One line each, for the PDF and the list."),
      kindOnly(lines("activities", "Activity"), "education"),
      {
        name: "related",
        type: "relationship",
        relationTo: "cv-entries",
        hasMany: true,
        admin: { description: "Other CV entries to link." },
      },
      { name: "body", type: "richText" },
      {
        name: "featured",
        type: "checkbox",
        defaultValue: false,
        admin: {
          components: CHECK_CELL,
          position: "sidebar",
          description:
            '/cv shows these first; the rest wait behind "show all".',
        },
      },
      hidden("Left off the site and the public database for now."),
      tags(),
    ],
  },
  { drafts: true, preview: "cv-entries" },
);
