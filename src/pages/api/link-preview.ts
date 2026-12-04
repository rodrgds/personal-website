// GET /api/link-preview?url=<external url>: the page's title, description
// and picture for the hover previews (src/lib/peek.ts).
import type { APIRoute } from "astro";
import {
  linkPreview,
  publicUrl,
  type LinkPreview,
} from "../../lib/link-preview";

export const prerender = false;

const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { at: number; preview: Promise<LinkPreview> }>();

export const GET: APIRoute = async ({ url }) => {
  const target = await publicUrl(url.searchParams.get("url") ?? "");
  if (!target || target.hostname === url.hostname) {
    return Response.json(
      { error: "Unsupported URL" },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }
  const key = target.toString();
  let entry = cache.get(key);
  if (!entry || Date.now() - entry.at > TTL_MS) {
    entry = { at: Date.now(), preview: linkPreview(target) };
    cache.delete(key);
    cache.set(key, entry);
    if (cache.size > MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  }
  return Response.json(await entry.preview, {
    headers: { "cache-control": "public, max-age=86400" },
  });
};
