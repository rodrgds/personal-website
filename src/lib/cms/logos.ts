import type { JsonObject, JsonValue } from "../json";
import { getStore } from "../personal-data/store";
import { cachedLoader, relationId } from "./content";
import { assetPath, warmAssets } from "./media-cache";

// Logos are the Payload media in the `Logos` folder. Their `contrast` says
// how a logo stays readable: `white` logos turn black on a light page,
// `black` logos turn white on a dark one, `monochrome` ones follow the text
// colour. A logo with a `darkVariant` swaps to it on a dark page and needs
// no tone class. They are served 64px wide as WebP (SVGs come back as they
// are).

interface MediaDoc extends JsonObject {
  id: number;
  contrast: string | null;
  darkVariant: JsonValue;
}

export interface Logo {
  classes: string;
  /** Media id of the version for a dark page, when the logo has one. */
  dark?: string;
}

const TONES = new Map([
  ["white", "logo-needs-invert"],
  ["black", "logo-needs-dark-invert"],
  ["monochrome", "logo-exact-monochrome"],
]);

/** Every logo by media id: its class names and dark variant. */
export const getLogos = cachedLoader(
  "logos",
  async (): Promise<Map<string, Logo>> => {
    const files = await getStore().readAll<MediaDoc>("media", {
      fields: ["contrast", "darkVariant"],
      filter: { "folder.name": { _eq: "Logos" } },
    });
    const logos = files.map((file) => ({
      id: String(file.id),
      contrast: file.contrast,
      dark: relationId(file.darkVariant),
    }));
    // Fetch every logo into the /media cache now, so the first visit after a
    // restart does not wait on a request per logo.
    warmAssets(
      logos.flatMap((logo) =>
        [logo.id, logo.dark].flatMap((id) =>
          id ? assetPath(id, 64, "webp") : [],
        ),
      ),
    );
    return new Map(
      logos.map((logo): [string, Logo] => {
        if (logo.dark) return [logo.id, { classes: "logo", dark: logo.dark }];
        const tone = TONES.get(logo.contrast ?? "");
        return [logo.id, { classes: tone ? `logo ${tone}` : "logo" }];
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
      const src = /\ssrc="\/media\/(\d+)([^"]*)"/.exec(tag);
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
