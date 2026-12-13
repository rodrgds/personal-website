// New site notes: the folder, file name and frontmatter of each kind, as
// drafts (`publish: false`) whose fields already pass the folder's schema
// once published.

import { CV_KINDS } from "../../src/lib/vault/schemas";
import { SITE_ROOT } from "./check";

export type NoteKind = "post" | "fave" | "use" | "cv";

export const FAVE_KINDS = [
  "movies",
  "shows",
  "podcasts",
  "books",
  "blogs",
  "articles",
  "videos",
  "cool",
] as const;

export { CV_KINDS };

export const FOLDER_OF = {
  post: "posts",
  fave: "faves",
  use: "uses",
  cv: "cv",
} as const satisfies Record<NoteKind, string>;

/** A URL segment from a title: lower case letters, digits and dashes. */
export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** A YAML scalar for a text value: plain when safe, else double quoted. */
function text(value: string): string {
  return /^[\w][\w .,'()&+/-]*$/.test(value) &&
    !/^(true|false|null|yes|no|~|[\d.-]+)$/i.test(value)
    ? value
    : JSON.stringify(value);
}

export interface NewNote {
  /** Vault path of the note. */
  path: string;
  content: string;
}

/** A draft note of `kind` titled `title`; `variant` is the CV or fave kind. */
export function newNote(
  kind: NoteKind,
  title: string,
  variant: string,
  today = new Date(),
): NewNote {
  const slug = slugify(title) || "untitled";
  const day = today.toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const fields: string[] = ["publish: false", `slug: ${text(slug)}`];
  let body = "";
  switch (kind) {
    case "post":
      fields.push(
        `title: ${text(title)}`,
        "description: ",
        `publishedAt: ${day}`,
        "tags: []",
      );
      body = "Write the post here.\n";
      break;
    case "cv":
      fields.push(
        `kind: ${variant}`,
        `name: ${text(title)}`,
        "tagline: ",
        `startDate: ${month}`,
        "endDate: ",
        "tags: []",
        "bullets: []",
      );
      body = "What it is, what you did, and what came of it.\n";
      break;
    case "fave":
      fields.push(
        `kind: ${variant}`,
        `title: ${text(title)}`,
        "creator: ",
        "year: ",
        "rating: ",
        "url: ",
        "comment: ",
      );
      break;
    case "use":
      fields.push(
        `name: ${text(title)}`,
        "section: ",
        "description: ",
        "url: ",
      );
      break;
  }
  return {
    path: `${SITE_ROOT}/${FOLDER_OF[kind]}/${slug}.md`,
    content: `---\n${fields.join("\n")}\n---\n\n${body}`,
  };
}
