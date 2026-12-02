// The first picture an entry shows, for hover cards on the timeline and the
// home. A project's `cover` wins; otherwise it is the first `/media/<id>`
// image in the entry's Markdown.
import { mediaUrl } from "../lib/cms/media";
import type { CVCollectionsData } from "./types";

const MEDIA = /\(\/media\/([0-9a-f-]{36})[^)]*\)/i;

export interface CVCover {
  src: string;
  /** What the hover card's title bar says. */
  label: string;
}

/** Cover images by entry slug, resized for hover cards. */
export async function getCVCovers(
  data: CVCollectionsData,
  width = 720,
): Promise<Map<string, CVCover>> {
  const covers = new Map<string, CVCover>();
  for (const entry of [
    ...data.experience,
    ...data.projects,
    ...data.education,
    ...data.honors,
    ...data.certifications,
  ]) {
    const id =
      ("cover" in entry.data ? entry.data.cover : undefined) ??
      MEDIA.exec(entry.body ?? "")?.[1];
    const src = mediaUrl(id, { width });
    if (src) covers.set(entry.id, { src, label: `${entry.id}.png` });
  }
  return covers;
}
