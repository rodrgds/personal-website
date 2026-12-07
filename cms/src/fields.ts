import type { Condition, Field, TextField } from "payload";

/** The address part of a row, like the Directus string primary keys. */
export const slug = (description?: string): TextField => ({
  name: "slug",
  type: "text",
  required: true,
  unique: true,
  index: true,
  admin: { description },
});

/** Adds admin options to any field, keeping its own. */
export const withAdmin = (field: Field, admin: Field["admin"]): Field =>
  Object.assign({}, field, { admin: { ...field.admin, ...admin } });

/** Shows a field only for some values of the `kind` select. */
export const onlyFor =
  (...kinds: string[]): Condition =>
  (data) =>
    kinds.includes(data?.kind);

/** Two fields side by side. */
export const row = (...fields: Field[]): Field => ({
  type: "row",
  fields: fields.map((field) =>
    withAdmin(field, { width: "50%", ...field.admin }),
  ),
});

/** A list of short lines that can be dragged, like Directus' simple list. */
export const lines = (
  name: string,
  label: string,
  description?: string,
): Field => ({
  name,
  type: "array",
  labels: { singular: label, plural: label + "s" },
  admin: { description, initCollapsed: false },
  fields: [{ name: "text", type: "text", required: true, label: false }],
});

export const tags = (name = "tags"): Field => ({
  name,
  type: "text",
  hasMany: true,
  admin: { position: "sidebar" },
});

/** List cell for a checkbox: a mark when on, nothing when off. */
export const CHECK_CELL = { Cell: "/components/CheckCell" };

export const hidden = (description?: string): Field => ({
  name: "hidden",
  type: "checkbox",
  defaultValue: false,
  admin: { position: "sidebar", description, components: CHECK_CELL },
});

export const upload = (
  name: string,
  description?: string,
  position?: "sidebar",
): Field => ({
  name,
  type: "upload",
  relationTo: "media",
  admin: {
    description,
    position,
    components: { Cell: "/components/ThumbCell" },
  },
});
