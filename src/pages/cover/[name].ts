// Album covers for the stats charts: last.fm's 300x300 original (one is a
// 10 MB animated GIF) becomes a small static WebP on this origin. Only
// last.fm cover paths are fetched, so this is no open proxy.
import type { APIRoute } from "astro";
import sharp from "sharp";

const NAME = /^([0-9a-f]{32})\.(jpg|jpeg|png|gif|webp)\.webp$/;
const SIZE = 96;
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_SOURCE = 32 * 1024 * 1024;

const cache = new Map<string, Buffer>();
const inflight = new Map<string, Promise<Buffer | null>>();
let totalBytes = 0;

async function make(hash: string, ext: string): Promise<Buffer | null> {
  const response = await fetch(
    `https://lastfm.freetls.fastly.net/i/u/300x300/${hash}.${ext}`,
    { signal: AbortSignal.timeout(15_000) },
  );
  if (!response.ok) return null;
  const source = Buffer.from(await response.arrayBuffer());
  if (source.byteLength > MAX_SOURCE) return null;
  return sharp(source, { animated: false })
    .resize(SIZE, SIZE, { fit: "cover" })
    .webp({ quality: 80 })
    .toBuffer();
}

export const GET: APIRoute = async ({ params }) => {
  const match = NAME.exec(params.name ?? "");
  if (!match) return new Response(null, { status: 404 });
  const [name, hash = "", ext = ""] = match;
  let body = cache.get(name);
  if (!body) {
    let pending = inflight.get(name);
    if (!pending) {
      pending = make(hash, ext)
        .catch(() => null)
        .finally(() => inflight.delete(name));
      inflight.set(name, pending);
    }
    const made = await pending;
    if (!made) return new Response(null, { status: 404 });
    body = made;
    if (!cache.has(name)) {
      cache.set(name, made);
      totalBytes += made.byteLength;
      for (const [oldest, old] of cache) {
        if (totalBytes <= MAX_BYTES) break;
        cache.delete(oldest);
        totalBytes -= old.byteLength;
      }
    }
  }
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};
