// The tab icon: the home page's photo (Directus `homepage.image`), cut round
// around the face like on the page. Made once per photo and kept in memory;
// browsers keep it a day, so a new photo shows up within one.
import type { APIRoute } from "astro";
import sharp from "sharp";

import { getHomepageContent } from "../lib/cms/homepage";
import { assetPath, load } from "../lib/cms/media-cache";

const SIZE = 64;
const ROUND = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${SIZE / 2}"/></svg>`,
);

let made: { id: string; body: Buffer } | undefined;

async function make(id: string): Promise<Buffer | null> {
  const entry = await load(assetPath(id, 320, "png"));
  if (entry === "missing" || entry === "failed") return null;
  const source = sharp(Buffer.from(entry.body));
  const { width = 0, height = 0 } = await source.metadata();
  // A portrait's face sits in the middle, a little above centre: the
  // middle 70% of the width, from near the top.
  const side = Math.round(Math.min(width, height) * 0.7);
  return source
    .extract({
      left: Math.round((width - side) / 2),
      top: Math.round(Math.min(height - side, height * 0.05)),
      width: side,
      height: side,
    })
    .resize(SIZE, SIZE)
    .composite([{ input: ROUND, blend: "dest-in" }])
    .png()
    .toBuffer();
}

export const GET: APIRoute = async () => {
  const { imageId } = await getHomepageContent();
  if (!imageId) {
    return new Response(null, {
      status: 302,
      headers: { Location: "/icons/favicon-32x32.png" },
    });
  }
  if (made?.id !== imageId) {
    const body = await make(imageId).catch(() => null);
    if (!body) return new Response(null, { status: 502 });
    made = { id: imageId, body };
  }
  return new Response(new Uint8Array(made.body), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
};
