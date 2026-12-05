// POST /api/refresh: Directus calls this after every content edit (the
// "Refresh the site" flow), so the change shows on the next load instead
// of within ten minutes. It carries the site's own Directus token as a
// shared secret.
import { timingSafeEqual } from "node:crypto";

import type { APIRoute } from "astro";

import { expireContent } from "../../lib/cms/content";
import { rebuildPublicDatabase } from "../../lib/db/server";

function allowed(header: string | null): boolean {
  const token =
    process.env.DIRECTUS_ACCESS_TOKEN ??
    import.meta.env.DIRECTUS_ACCESS_TOKEN ??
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
  rebuildPublicDatabase();
  return new Response(null, { status: 202 });
};
