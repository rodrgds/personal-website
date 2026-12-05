import type { JsonObject } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { cachedLoader } from "./content";
import { getLogos, markLogos } from "./logos";
import { renderMarkdown } from "./markdown";
import { mediaUrl } from "./media";

interface HomepageRecord extends JsonObject {
  title: string | null;
  image: string | null;
  image_alt: string | null;
  bio_markdown: string | null;
  writings_heading: string | null;
}

export interface HomepageContent {
  title: string;
  /** The photo's Directus file id; the favicon is cut from it. */
  imageId?: string;
  imageSrc?: string;
  /** The photo at 1x, 2x and 3x of its 160px, as WebP. */
  imageSrcset?: string;
  imageAlt: string;
  bioHtml: string;
  writingsHeading: string;
}

/** The home page's name, photo and list, from the `homepage` singleton. */
export const getHomepageContent = cachedLoader(
  "homepage",
  async (): Promise<HomepageContent> => {
    const record = await getPersonalDataDirectus().request<HomepageRecord>(
      "/items/homepage",
      {
        query: {
          fields: "title,image,image_alt,bio_markdown,writings_heading",
        },
        retries: 1,
      },
    );
    const title = record?.title?.trim() || "Rodrigo Dias";
    return {
      title,
      imageId: record?.image ?? undefined,
      imageSrc: mediaUrl(record?.image, { width: 320, format: "webp" }),
      imageSrcset: record?.image
        ? [160, 320, 480]
            .map(
              (width) =>
                `${mediaUrl(record.image, { width, format: "webp" })} ${width}w`,
            )
            .join(", ")
        : undefined,
      imageAlt: record?.image_alt?.trim() || title,
      bioHtml: markLogos(
        renderMarkdown(record?.bio_markdown),
        await getLogos(),
      ),
      writingsHeading: record?.writings_heading?.trim() || "Writings",
    };
  },
);
