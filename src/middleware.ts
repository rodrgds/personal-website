import { defineMiddleware } from "astro:middleware";

import { CMS_PUBLIC_URL } from "./config";
import { keepStatsFresh } from "./lib/stats";

const SECURITY_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  // Only the CMS may frame these pages: Payload's live preview shows the
  // page beside the form. A local CMS runs on port 3100.
  "Content-Security-Policy": `frame-ancestors 'self' ${CMS_PUBLIC_URL}${
    import.meta.env.DEV ? " http://localhost:3100 http://127.0.0.1:3100" : ""
  }`,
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
// check) loads this file: the stats are read back or worked out then, and
// again after each weekly cut, so no visitor waits for them.
if (import.meta.env.PROD) keepStatsFresh();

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
