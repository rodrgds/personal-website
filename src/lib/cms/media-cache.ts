// In-memory cache of Directus asset responses for the /media proxy: kept for
// an hour, bounded by total bytes with the least recently used entry evicted
// first, and concurrent requests for a file share one upstream fetch.
import { getPersonalDataDirectus } from "../personal-data/directus";

const MAX_BYTES = 64 * 1024 * 1024;
const FRESH_MS = 60 * 60 * 1000;
const PASSED_HEADERS = ["content-type", "etag", "last-modified"];

export interface Entry {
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

export async function load(
  path: string,
): Promise<Entry | "missing" | "failed"> {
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

/** The upstream path the /media proxy uses for a file at a width. */
export function assetPath(id: string, width: number, format?: string): string {
  return `/assets/${id}?width=${width}&withoutEnlargement=true${format ? `&format=${format}` : ""}`;
}

/**
 * Fetch files into the cache in the background, a few at a time, so the first
 * visit after a restart finds them. Failures are ignored; the route retries.
 */
export function warmAssets(paths: string[], parallel = 8): void {
  const queue = [...paths];
  const worker = async (): Promise<void> => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      await load(path).catch(() => undefined);
    }
  };
  for (let i = 0; i < parallel; i++) void worker();
}
