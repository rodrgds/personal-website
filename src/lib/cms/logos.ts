import type { Media as MediaDoc } from "../../../cms/src/payload-types";
import { getStore } from "../personal-data/store";
import { logoOf, type Logo } from "../vault/conventions";
import { getSnapshot, isVault } from "../vault/store";
import { cachedLoader } from "./cache";
import { relationId } from "./values";
import { assetPath, warmAssets } from "./media-cache";

// Logos are the Payload media in the `Logos` folder (with the vault
// source, the files site/assets/media.json puts in that folder). Their
// `contrast` says how a logo stays readable: `white` logos turn black on a
// light page, `black` logos turn white on a dark one, `monochrome` ones
// follow the text colour. A logo with a `darkVariant` swaps to it on a dark
// page and needs no tone class. They are served 64px wide as WebP (SVGs
// come back as they are).

export { logoPicture, type Logo } from "../vault/conventions";

const payloadLogos = cachedLoader(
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
      logos.map((logo): [string, Logo] => [
        logo.id,
        logoOf(logo.contrast, logo.dark),
      ]),
    );
  },
);

/** Every logo by media id: its class names and dark variant. */
export async function getLogos(): Promise<Map<string, Logo>> {
  return isVault() ? (await getSnapshot()).logos : payloadLogos();
}
