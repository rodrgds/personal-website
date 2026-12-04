// Directus files, served from this site so pages never link to the Directus
// host. `?width=` and `?format=` resize and convert through Directus' own
// transforms; the original stays in Directus.
//
// Each request used to go back to Directus (about 200 ms on the VPS), so a
// page of covers trickled in. Responses are now kept in memory for an hour,
// bounded by total bytes with the least recently used entry evicted first,
// and concurrent requests for the same file share one upstream fetch.
import type { APIRoute } from "astro";

import { isFileId } from "../../lib/cms/media";
import { getPersonalDataDirectus } from "../../lib/personal-data/directus";

const FORMATS = new Set(["webp", "avif", "jpg", "png"]);
const MAX_BYTES = 64 * 1024 * 1024;
const FRESH_MS = 60 * 60 * 1000;
const PASSED_HEADERS = ["content-type", "etag", "last-modified"];

interface Entry {
  body: ArrayBuffer;
  headers: Array<[string, string]>;
  at: number;
}

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry | "missing" | "failed">>();
let totalBytes = 0;

function forget(key: string): void {
  const old = entries.get(key);
  if (!old) return;
  entries.delete(key);
  totalBytes -= old.body.byteLength;
}

function remember(key: string, entry: Entry): void {
  forget(key);
  if (entry.body.byteLength > MAX_BYTES / 8) return;
  entries.set(key, entry);
  totalBytes += entry.body.byteLength;
  for (const oldest of entries.keys()) {
    if (totalBytes <= MAX_BYTES) break;
    forget(oldest);
  }
}

async function fetchEntry(path: string): Promise<Entry | "missing" | "failed"> {
  const upstream = await getPersonalDataDirectus().fetchRaw(path);
  if (!upstream.ok) {
    return upstream.status === 403 || upstream.status === 404
      ? "missing"
      : "failed";
  }
  const headers: Array<[string, string]> = [];
  for (const name of PASSED_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) headers.push([name, value]);
  }
  return { body: await upstream.arrayBuffer(), headers, at: Date.now() };
}

async function load(path: string): Promise<Entry | "missing" | "failed"> {
  const cached = entries.get(path);
  if (cached && Date.now() - cached.at < FRESH_MS) {
    // Most recently used goes to the end of the eviction order.
    entries.delete(path);
    entries.set(path, cached);
    return cached;
  }
  const pending = inflight.get(path);
  if (pending) return pending;
  const request = fetchEntry(path)
    .then((entry) => {
      if (entry !== "missing" && entry !== "failed") remember(path, entry);
      return entry;
    })
    .finally(() => inflight.delete(path));
  inflight.set(path, request);
  return request;
}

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
  const etag = out.get("etag");
  if (etag && request.headers.get("if-none-match") === etag) {
    out.delete("content-type");
    return new Response(null, { status: 304, headers: out });
  }
  return new Response(entry.body.slice(0), { status: 200, headers: out });
};
