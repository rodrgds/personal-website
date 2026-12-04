import type { JsonObject } from "../json";
import { isJsonString } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { cachedLoader } from "./content";
import { assetPath, warmAssets } from "./media-cache";

// Logos are the Directus files in the `Logos` folder. A tag says how a logo
// keeps its contrast: `white` logos turn black on a light page, `black`
// logos turn white on a dark one, `monochrome` ones follow the text colour.
// A logo with a `dark_variant` file swaps to it on a dark page and needs no
// tone class. They are served 64px wide as WebP (SVGs come back as they
// are).

interface FileRow extends JsonObject {
  id: string;
  tags: string[] | null;
  dark_variant: string | null;
}

export interface Logo {
  classes: string;
  /** File id of the version for a dark page, when the logo has one. */
  dark?: string;
}

const TONES = new Map([
  ["white", "logo-needs-invert"],
  ["black", "logo-needs-dark-invert"],
  ["monochrome", "logo-exact-monochrome"],
]);

/** Every logo file by id: its class names and dark variant. */
export const getLogos = cachedLoader(
  "logos",
  async (): Promise<Map<string, Logo>> => {
    const files = await getPersonalDataDirectus().request<FileRow[]>("/files", {
      query: {
        fields: "id,tags,dark_variant",
        filter: { folder: { name: { _eq: "Logos" } } },
        limit: -1,
      },
      retries: 1,
    });
    // Fetch every logo into the /media cache now, so the first visit after a
    // restart does not wait on a request per logo.
    warmAssets(
      (files ?? []).flatMap((file) =>
        [file.id, file.dark_variant].flatMap((id) =>
          id ? assetPath(id, 64, "webp") : [],
        ),
      ),
    );
    return new Map(
      (files ?? []).map((file): [string, Logo] => {
        if (file.dark_variant) {
          return [file.id, { classes: "logo", dark: file.dark_variant }];
        }
        const tags = Array.isArray(file.tags)
          ? file.tags.filter(isJsonString)
          : [];
        const tone = tags.flatMap((tag) => TONES.get(tag) ?? []);
        return [file.id, { classes: ["logo", ...tone].join(" ") }];
      }),
    );
  },
);

/** The `<img>` of a logo, inside a `<picture>` when it has a dark variant. */
export function logoPicture(img: string, dark: string | undefined): string {
  return dark
    ? `<picture><source media="(prefers-color-scheme: dark)" srcset="/media/${dark}?width=64&format=webp">${img}</picture>`
    : img;
}

/**
 * Give logo images in rendered Markdown their classes, so a logo written as
 * `![](/media/<id>)` sits in the line like the ones on other pages. A logo
 * right before a link is kept on one line with it (.logo-word), so a narrow
 * screen never leaves the logo at the end of one line and its name on the
 * next.
 */
export function markLogos(html: string, logos: Map<string, Logo>): string {
  return html.replace(
    /<img\b[^>]*>(<a\b[^>]*>[^<]*<\/a>)?/g,
    (match: string, link: string | undefined) => {
      const tag = link ? match.slice(0, -link.length) : match;
      const src = /\ssrc="\/media\/([0-9a-f-]{36})([^"]*)"/.exec(tag);
      const logo = src ? logos.get(src[1] ?? "") : undefined;
      if (!src || !logo) return match;
      const sized = src[2]
        ? src[0]
        : `${src[0].slice(0, -1)}?width=64&format=webp"`;
      const img = tag.replace(src[0], `${sized} class="${logo.classes}"`);
      const picture = logoPicture(img, logo.dark);
      return link
        ? `<span class="logo-word">${picture}${link}</span>`
        : picture;
    },
  );
}
