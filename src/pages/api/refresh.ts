// POST /api/refresh: Payload's hooks call this after every content edit, so
// the change shows on the next load: the cached reads expire. It carries
// SITE_REFRESH_SECRET as a bearer token.
import { timingSafeEqual } from "node:crypto";

import type { APIRoute } from "astro";

import { expireContent } from "../../lib/cms/content";

function allowed(header: string | null): boolean {
  const token =
    process.env.SITE_REFRESH_SECRET ??
    import.meta.env.SITE_REFRESH_SECRET ??
    "";
  if (!token || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${token}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export const POST: APIRoute = ({ request }) => {
  if (!allowed(request.headers.get("authorization"))) {
    return new Response(null, { status: 401 });
  }
  expireContent();
  return new Response(null, { status: 202 });
};
