import type { JsonObject } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { cachedLoader } from "./content";
import { getLogoClasses, markLogos } from "./logos";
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
  imageSrc?: string;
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
      imageSrc: mediaUrl(record?.image, { width: 480 }),
      imageAlt: record?.image_alt?.trim() || title,
      bioHtml: markLogos(
        renderMarkdown(record?.bio_markdown),
        await getLogoClasses(),
      ),
      writingsHeading: record?.writings_heading?.trim() || "Writings",
    };
  },
);
