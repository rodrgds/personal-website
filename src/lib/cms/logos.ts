import type { JsonObject } from "../json";
import { isJsonString } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { cachedLoader } from "./content";

// Logos are the Directus files in the `Logos` folder. A tag says how a logo
// keeps its contrast: `white` logos turn black on a light page, `black`
// logos turn white on a dark one, `monochrome` ones follow the text colour.

interface FileRow extends JsonObject {
  id: string;
  tags: string[] | null;
}

const TONES = new Map([
  ["white", "logo-needs-invert"],
  ["black", "logo-needs-dark-invert"],
  ["monochrome", "logo-exact-monochrome"],
]);

/** Class names for every logo file, by file id. */
export const getLogoClasses = cachedLoader(
  "logos",
  async (): Promise<Map<string, string>> => {
    const files = await getPersonalDataDirectus().request<FileRow[]>("/files", {
      query: {
        fields: "id,tags",
        filter: { folder: { name: { _eq: "Logos" } } },
        limit: -1,
      },
      retries: 1,
    });
    return new Map(
      (files ?? []).map((file) => {
        const tags = Array.isArray(file.tags)
          ? file.tags.filter(isJsonString)
          : [];
        const tone = tags.flatMap((tag) => TONES.get(tag) ?? []);
        return [file.id, ["logo", ...tone].join(" ")];
      }),
    );
  },
);

/**
 * Give logo images in rendered Markdown their classes, so a logo written as
 * `![](/media/<id>)` sits in the line like the ones on other pages.
 */
export function markLogos(html: string, classes: Map<string, string>): string {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = /\ssrc="\/media\/([0-9a-f-]{36})([^"]*)"/.exec(tag);
    const names = src ? classes.get(src[1] ?? "") : undefined;
    if (!src || !names) return tag;
    const sized = src[2] ? src[0] : `${src[0].slice(0, -1)}?width=64"`;
    return tag.replace(src[0], `${sized} class="${names}"`);
  });
}
