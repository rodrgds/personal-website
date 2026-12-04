// Directus files, served from this site so pages never link to the Directus
// host. `?width=` and `?format=` resize and convert through Directus' own
// transforms; the original stays in Directus.
//
// Responses come from the in-memory cache in lib/cms/media-cache.ts; going
// back to Directus costs about 200 ms on the VPS.
import type { APIRoute } from "astro";

import { isFileId } from "../../lib/cms/media";
import { load } from "../../lib/cms/media-cache";

const FORMATS = new Set(["webp", "avif", "jpg", "png"]);
export const GET: APIRoute = async ({ params, url, request }) => {
  const id = params.id ?? "";
  if (!isFileId(id)) return new Response("Not found", { status: 404 });

  const query = new URLSearchParams();
  const width = Number(url.searchParams.get("width"));
  if (Number.isInteger(width) && width >= 16 && width <= 2400) {
    query.set("width", String(width));
    query.set("withoutEnlargement", "true");
  }
  const format = url.searchParams.get("format") ?? "";
  if (FORMATS.has(format)) query.set("format", format);

  const entry = await load(`/assets/${id}${query.size ? `?${query}` : ""}`);
  if (entry === "missing") return new Response("Not found", { status: 404 });
  if (entry === "failed") return new Response("Bad gateway", { status: 502 });

  const out = new Headers(entry.headers);
  // A file keeps its id when replaced in Directus, so not immutable: a
  // month, then served while it checks again.
  out.set(
    "Cache-Control",
    "public, max-age=2592000, stale-while-revalidate=31536000",
  );
  out.set("X-Content-Type-Options", "nosniff");
  // SVGs are drawings; they may not run scripts when opened directly.
  out.set(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
  );
  const etag = out.get("etag");
  if (etag && request.headers.get("if-none-match") === etag) {
    out.delete("content-type");
    return new Response(null, { status: 304, headers: out });
  }
  return new Response(entry.body.slice(0), { status: 200, headers: out });
};
