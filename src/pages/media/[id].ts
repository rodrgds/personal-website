// Directus files, served from this site so pages never link to the Directus
// host. `?width=` resizes through Directus' own transforms.
import type { APIRoute } from "astro";

import { isFileId } from "../../lib/cms/media";
import { getPersonalDataDirectus } from "../../lib/personal-data/directus";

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

  const headers = new Headers();
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch) headers.set("If-None-Match", ifNoneMatch);

  const upstream = await getPersonalDataDirectus().fetchRaw(
    `/assets/${id}${query.size ? `?${query}` : ""}`,
    { headers },
  );
  if (upstream.status === 304) return new Response(null, { status: 304 });
  if (!upstream.ok) {
    return new Response("Not found", {
      status: upstream.status === 403 || upstream.status === 404 ? 404 : 502,
    });
  }

  const out = new Headers();
  for (const name of [
    "content-type",
    "content-length",
    "etag",
    "last-modified",
  ]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  out.set(
    "Cache-Control",
    "public, max-age=86400, stale-while-revalidate=604800",
  );
  out.set("X-Content-Type-Options", "nosniff");
  // SVGs are drawings; they may not run scripts when opened directly.
  out.set(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
  );
  return new Response(upstream.body, { status: 200, headers: out });
};
