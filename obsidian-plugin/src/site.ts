// Where a site note shows on rgo.pt.

import { z } from "zod";

import type { Folder } from "../../src/lib/vault/schemas";

export const SITE_URL = "https://rgo.pt";

const optionalText = z.string().optional().catch(undefined);

/** The frontmatter a page's address is made from; anything else, or a
 * value of the wrong type, is ignored. */
export const PageFieldsSchema = z.object({
  slug: optionalText,
  title: optionalText,
  name: optionalText,
  url: optionalText,
});

export type PageFields = z.infer<typeof PageFieldsSchema>;

/** A text fragment that scrolls a list page to `text`. */
function fragment(text: string | undefined): string {
  return text ? `#:~:text=${encodeURIComponent(text)}` : "";
}

/** The page of a note in `folder` named `name`. */
export function pageUrl(
  folder: Folder,
  name: string,
  fields: PageFields,
): string {
  switch (folder) {
    case "posts":
      return `${SITE_URL}/posts/${fields.slug ?? ""}`;
    case "cv":
      return `${SITE_URL}/cv/${fields.slug ?? ""}`;
    case "cv-skills":
      return `${SITE_URL}/cv.pdf`;
    case "faves":
      return `${SITE_URL}/faves${fragment(fields.title)}`;
    case "uses":
      return `${SITE_URL}/uses${fragment(fields.name)}`;
    case "socials":
      return fields.url && /^https?:/.test(fields.url)
        ? fields.url
        : `${SITE_URL}/`;
    case "pages":
      return name === "about" ? `${SITE_URL}/about` : `${SITE_URL}/`;
  }
}

/** The note's page on rgo.pt, or undefined when it has none there:
 * socials link to other sites, and a post or CV entry needs a slug. */
export function sitePageUrl(
  folder: Folder,
  name: string,
  fields: PageFields,
): string | undefined {
  if (folder === "socials") return undefined;
  if ((folder === "posts" || folder === "cv") && !fields.slug) return undefined;
  return pageUrl(folder, name, fields);
}

/** The tooltip of the "Open on rgo.pt" button. */
export function openTooltip(folder: Folder, published: boolean): string {
  if (published) return "Open on rgo.pt";
  return folder === "posts" || folder === "cv"
    ? "Open on rgo.pt (not published yet: the page will 404 until it is)"
    : "Open on rgo.pt (not published yet: the page will not show it until it is)";
}
