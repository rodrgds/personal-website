// The public database behind /db. See src/lib/db/server.ts for how it is
// built and cached.
import { gzipSync } from "node:zlib";
import type { APIRoute } from "astro";

import { getPublicDatabase } from "../../lib/db/server";

export const GET: APIRoute = async ({ request }) => {
  const current = await getPublicDatabase();
  const gzip = /\bgzip\b/.test(request.headers.get("accept-encoding") ?? "");
  const headers = new Headers({
    "Content-Type": "application/vnd.sqlite3",
    Vary: "Accept-Encoding",
    "Content-Disposition": 'inline; filename="rgo.sqlite"',
    "Cache-Control": "public, max-age=0, must-revalidate",
    ETag: current.etag,
  });
  if (request.headers.get("if-none-match") === current.etag) {
    return new Response(null, { status: 304, headers });
  }
  if (gzip) headers.set("Content-Encoding", "gzip");
  return new Response(
    gzip ? new Uint8Array(gzipSync(current.bytes)) : current.bytes,
    { headers },
  );
};
