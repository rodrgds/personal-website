// Directus files are served through /media/<id> on this site, so pages never
// link to the Directus host and the proxy can cache them.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isFileId(value: string): boolean {
  return UUID.test(value);
}

/** Options for a resized copy; Directus keeps the original. */
export interface MediaOptions {
  width?: number;
  /** WebP for photos and covers; leave unset for logos, which may be SVG. */
  format?: "webp";
}

/** The site URL for a Directus file id, optionally resized to `width`. */
export function mediaUrl(
  id: string | null | undefined,
  options: MediaOptions = {},
): string | undefined {
  if (!id) return undefined;
  if (!isFileId(id)) return id;
  const query = new URLSearchParams();
  if (options.width) query.set("width", String(options.width));
  if (options.format) query.set("format", options.format);
  return `/media/${id}${query.size ? `?${query}` : ""}`;
}

/**
 * The Directus Markdown editor inserts images as `<directus>/assets/<id>`.
 * Point those, and bare `/assets/<id>` paths, at the proxy.
 */
export function rewriteAssetUrls(source: string): string {
  return source.replace(
    /(?:https?:\/\/[^\s)"']+)?\/assets\/([0-9a-f-]{36})(\?[^\s)"']*)?/gi,
    (match, id: string, query: string | undefined) =>
      isFileId(id) ? `/media/${id}${query ?? ""}` : match,
  );
}

/** The Directus file id in a `/media/<id>` URL, or the id itself. */
export function fileIdOf(value: string | null | undefined): string | null {
  if (!value) return null;
  if (isFileId(value)) return value;
  const match = /\/media\/([0-9a-f-]{36})/i.exec(value);
  return match?.[1] ?? null;
}

/** A local, resized source for a Directus file URL; other URLs pass through. */
export function imageSrc(
  value: string | null | undefined,
  width: number,
  format?: MediaOptions["format"],
): string | undefined {
  const id = fileIdOf(value);
  return id ? mediaUrl(id, { width, format }) : (value ?? undefined);
}
