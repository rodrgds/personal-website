// Payload media is served through /media/<id> on this site, so pages never
// link to the CMS host and the route can cache them. An id is the numeric
// Payload id; the old Directus file UUIDs still resolve (the route sends them
// to the numeric URL).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUMERIC = /^\d+$/;

export function isFileId(value: string): boolean {
  return NUMERIC.test(value) || UUID.test(value);
}

/** Options for a resized copy; the original stays in Payload. */
export interface MediaOptions {
  width?: number;
  /** WebP for photos and covers; leave unset for logos, which may be SVG. */
  format?: "webp";
}

/** The site URL for a media id, optionally resized to `width`. */
export function mediaUrl(
  value: string | number | null | undefined,
  options: MediaOptions = {},
): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const id = String(value);
  if (!isFileId(id)) return id;
  const query = new URLSearchParams();
  if (options.width) query.set("width", String(options.width));
  if (options.format) query.set("format", options.format);
  return `/media/${id}${query.size ? `?${query}` : ""}`;
}

/**
 * Old Markdown bodies link images as `<directus>/assets/<uuid>`. Point those,
 * and bare `/assets/<uuid>` paths, at the media route.
 */
export function rewriteAssetUrls(source: string): string {
  return source.replace(
    /(?:https?:\/\/[^\s)"']+)?\/assets\/([0-9a-f-]{36})(\?[^\s)"']*)?/gi,
    (match, id: string, query: string | undefined) =>
      isFileId(id) ? `/media/${id}${query ?? ""}` : match,
  );
}

/** The media id in a `/media/<id>` URL, or the id itself. */
export function fileIdOf(
  value: string | number | null | undefined,
): string | null {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value);
  if (isFileId(text)) return text;
  const match = /\/media\/([0-9a-f-]{36}|\d+)/i.exec(text);
  return match?.[1] ?? null;
}

/** A local, resized source for a media URL; other URLs pass through. */
export function imageSrc(
  value: string | number | null | undefined,
  width: number,
  format?: MediaOptions["format"],
): string | undefined {
  const id = fileIdOf(value);
  return id
    ? mediaUrl(id, { width, format })
    : (value?.toString() ?? undefined);
}
