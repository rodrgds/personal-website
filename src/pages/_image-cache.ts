// Image endpoint with a memory cache. Astro's default endpoint runs sharp on
// every request (0.3 to 0.7 s on the VPS), so a page with dozens of images
// trickled in for first-time visitors. Image URLs carry content hashes, so a
// cached response never goes stale; the cache is bounded by total bytes and
// evicts the least recently used entry first.
import type { APIRoute } from "astro";
// The Node adapter's own endpoint reads source images from disk; the
// generic one would fetch them over HTTP from the public origin.
import { GET as renderImage } from "astro/assets/endpoint/node";

const MAX_BYTES = 96 * 1024 * 1024;

interface Entry {
  body: ArrayBuffer;
  headers: Array<[string, string]>;
}

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry | null>>();
let totalBytes = 0;

function remember(key: string, entry: Entry): void {
  if (entry.body.byteLength > MAX_BYTES) return;
  totalBytes += entry.body.byteLength;
  entries.set(key, entry);
  for (const [oldest, old] of entries) {
    if (totalBytes <= MAX_BYTES) break;
    entries.delete(oldest);
    totalBytes -= old.body.byteLength;
  }
}

function respond(entry: Entry, request: Request): Response {
  const headers = new Headers(entry.headers);
  const etag = headers.get("ETag");
  if (etag && request.headers.get("If-None-Match") === etag) {
    headers.delete("Content-Type");
    return new Response(null, { status: 304, headers });
  }
  return new Response(entry.body.slice(0), { status: 200, headers });
}

async function render(
  context: Parameters<APIRoute>[0],
  key: string,
): Promise<Entry | null> {
  const response = await renderImage(context);
  if (response.status !== 200) return null;
  const entry: Entry = {
    body: await response.arrayBuffer(),
    headers: [...response.headers],
  };
  remember(key, entry);
  return entry;
}

export const GET: APIRoute = async (context) => {
  const key = new URL(context.request.url).search;
  const hit = entries.get(key);
  if (hit) {
    // Re-insert to mark it as recently used.
    entries.delete(key);
    entries.set(key, hit);
    return respond(hit, context.request);
  }
  let pending = inflight.get(key);
  if (!pending) {
    pending = render(context, key).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  const entry = await pending;
  // Errors and non-200 answers are not cached: ask the default endpoint again.
  return entry ? respond(entry, context.request) : renderImage(context);
};
