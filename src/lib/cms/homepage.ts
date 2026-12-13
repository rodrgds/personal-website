import type { Homepage as HomepageDoc } from "../../../cms/src/payload-types";
import { getStore } from "../personal-data/store";
import { vaultHomepage } from "../vault/loaders";
import { isVault } from "../vault/store";
import { cachedLoader } from "./cache";
import { relationId } from "./values";
import { mediaUrl } from "./media";
import { renderRichText, richTextOf, type RichText } from "./richtext";

export interface HomepageContent {
  title: string;
  /** The photo's Payload media id; the favicon is cut from it. */
  imageId?: string;
  imageSrc?: string;
  /** The photo at 1x, 2x and 3x of its 160px, as WebP. */
  imageSrcset?: string;
  bioHtml: string;
  /** The long bio under "read more"; empty when there is none. */
  aboutHtml: string;
}

async function homepageOf(fields: {
  title: string | null | undefined;
  image: string | null;
  bio: RichText | null;
  about: RichText | null;
}): Promise<HomepageContent> {
  const [bio, about] = await Promise.all([
    renderRichText(fields.bio),
    renderRichText(fields.about),
  ]);
  const title = fields.title?.trim() || "Rodrigo Dias";
  const image = fields.image;
  return {
    title,
    imageId: image ?? undefined,
    imageSrc: mediaUrl(image, { width: 320, format: "webp" }),
    imageSrcset: image
      ? [160, 320, 480]
          .map(
            (width) =>
              `${mediaUrl(image, { width, format: "webp" })} ${width}w`,
          )
          .join(", ")
      : undefined,
    bioHtml: bio.html,
    aboutHtml: about.html,
  };
}

/** The home page's name, photo and bios, from the `homepage` global; its
 * latest draft for a preview. */
async function readHomepage(draft: boolean): Promise<HomepageContent> {
  // Depth 1 fills in the bio's links and uploads.
  const record = await getStore().readGlobal<HomepageDoc>("homepage", 1, draft);
  return homepageOf({
    title: record.title,
    image: relationId(record.image),
    bio: richTextOf(record.bio),
    about: richTextOf(record.about),
  });
}

const getPublished = cachedLoader("homepage", () => readHomepage(false));

/** The home page's content; the draft is read fresh, never cached. With
 * the vault source there are no drafts: site/pages/home.md and about.md. */
export async function getHomepageContent(
  draft = false,
): Promise<HomepageContent> {
  if (isVault()) return homepageOf(await vaultHomepage());
  return draft ? readHomepage(true) : getPublished();
}
