import { defineMiddleware } from "astro:middleware";

import { DIRECTUS_PUBLIC_URL } from "./config";
import { getStats } from "./lib/stats";

const SECURITY_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  // Only Directus may frame these pages: its live preview and visual
  // editor show the page beside the form (src/lib/admin.ts).
  "Content-Security-Policy": `frame-ancestors 'self' ${DIRECTUS_PUBLIC_URL}`,
} as const;

const EDU_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://cool.rgo.pt",
  "connect-src 'self' https://cool.rgo.pt",
  "img-src 'self' data: https://i.ytimg.com",
  "frame-src https:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

// Every deploy restarts the server. Its first request (the deploy's own
// check) loads this file: start the public database and the stats then, so
// no visitor waits for them.
if (import.meta.env.PROD) {
  getStats().catch((error: Error) =>
    console.error("[stats] warm-up failed", error),
  );
}

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  const headers = new Headers(response.headers);

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }

  if (context.url.pathname === "/edu" || context.url.pathname === "/edu/") {
    headers.set("Content-Security-Policy", EDU_CONTENT_SECURITY_POLICY);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
