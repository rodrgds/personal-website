import type { Media as MediaDoc } from "../../../cms/src/payload-types";
import { getStore } from "../personal-data/store";
import { cachedLoader } from "./cache";
import { relationId } from "./values";
import { assetPath, warmAssets } from "./media-cache";

// Logos are the Payload media in the `Logos` folder. Their `contrast` says
// how a logo stays readable: `white` logos turn black on a light page,
// `black` logos turn white on a dark one, `monochrome` ones follow the text
// colour. A logo with a `darkVariant` swaps to it on a dark page and needs
// no tone class. They are served 64px wide as WebP (SVGs come back as they
// are).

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
      contrast: file.contrast ?? null,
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
