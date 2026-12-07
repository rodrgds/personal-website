import type { JsonObject, JsonValue } from "../json";
import { getStore } from "../personal-data/store";
import { cachedLoader, markdownOf, relationId } from "./content";
import { getLogos, markLogos } from "./logos";
import { renderMarkdown } from "./markdown";
import { mediaUrl } from "./media";

interface HomepageDoc extends JsonObject {
  title: string | null;
  image: JsonValue;
  imageAlt: string | null;
  bio: JsonValue;
  writingsHeading: string | null;
  about: JsonValue;
}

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

/** The home page's name, photo, bios and list, from the `homepage` global. */
export const getHomepageContent = cachedLoader(
  "homepage",
  async (): Promise<HomepageContent> => {
    // Depth 1 fills in the bio's links and uploads.
    const [record, logos] = await Promise.all([
      getStore().readGlobal<HomepageDoc>("homepage", 1),
      getLogos(),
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
      bioHtml: markLogos(renderMarkdown(markdownOf(record.bio)), logos),
      writingsHeading: record.writingsHeading?.trim() || "Writings",
      aboutHtml: markLogos(renderMarkdown(markdownOf(record.about)), logos),
    };
  },
);
