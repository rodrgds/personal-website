import type { Homepage as HomepageDoc } from "../../../cms/src/payload-types";
import { getStore } from "../personal-data/store";
import { cachedLoader } from "./cache";
import { relationId } from "./values";
import { mediaUrl } from "./media";
import { renderRichText, richTextOf } from "./richtext";

export interface HomepageContent {
  title: string;
  /** The photo's Payload media id; the favicon is cut from it. */
  imageId?: string;
  imageSrc?: string;
  /** The photo at 1x, 2x and 3x of its 160px, as WebP. */
  imageSrcset?: string;
  imageAlt: string;
  bioHtml: string;
  writingsHeading: string;
  /** The long bio under "read more"; empty when there is none. */
  aboutHtml: string;
}

/** The home page's name, photo and bios, from the `homepage` global; its
 * latest draft for a preview. */
async function readHomepage(draft: boolean): Promise<HomepageContent> {
  // Depth 1 fills in the bio's links and uploads.
  const record = await getStore().readGlobal<HomepageDoc>("homepage", 1, draft);
  const [bio, about] = await Promise.all([
    renderRichText(richTextOf(record.bio)),
    renderRichText(richTextOf(record.about)),
  ]);
  const title = record.title?.trim() || "Rodrigo Dias";
  const image = relationId(record.image);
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
    imageAlt: record.imageAlt?.trim() || title,
    bioHtml: bio.html,
    writingsHeading: record.writingsHeading?.trim() || "Writings",
    aboutHtml: about.html,
  };
}

const getPublished = cachedLoader("homepage", () => readHomepage(false));

/** The home page's content; the draft is read fresh, never cached. */
export function getHomepageContent(draft = false): Promise<HomepageContent> {
  return draft ? readHomepage(true) : getPublished();
}
