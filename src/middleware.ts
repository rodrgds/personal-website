import type { APIContext, MiddlewareNext } from "astro";
import { defineMiddleware } from "astro:middleware";

import { CMS_PUBLIC_URL } from "./config";
import { keepStatsFresh } from "./lib/stats";
import {
  MAX_PREVIEW_BYTES,
  overlay,
  parsePreviewRequest,
} from "./lib/vault/preview";
import { isVault, withSnapshot } from "./lib/vault/store";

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

const text = (body: string, status: number) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

const escapeHtml = (value: string) =>
  value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// POST /_preview: the page that shows a draft note, rendered from the
// snapshot with the draft laid over it. Only a listener that sets
// X-Rgo-Preview (the tailnet one; the public vhost strips it) reaches it.
async function preview(
  context: APIContext,
  next: MiddlewareNext,
): Promise<Response> {
  const { request } = context;
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_PREVIEW_BYTES) return text("body over 2 MiB", 400);
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_PREVIEW_BYTES) {
    return text("body over 2 MiB", 400);
  }
  const parsed = parsePreviewRequest(body);
  if ("error" in parsed) return text(parsed.error, 400);
  const result = await overlay(parsed);
  if ("issues" in result) {
    const items = result.issues
      .map((issue) => `<li>${escapeHtml(issue)}</li>`)
      .join("");
    return new Response(
      `<!doctype html><meta charset="utf-8"><title>Invalid note</title>` +
        `<body style="font:14px system-ui;padding:1rem"><h1>${escapeHtml(parsed.path)}</h1>` +
        `<p>The frontmatter does not match its folder:</p><ul>${items}</ul>`,
      {
        status: 422,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }
  const { snapshot, page } = result;
  const rendered = await withSnapshot(snapshot, () =>
    next(new Request(new URL(page, context.url), { headers: request.headers })),
  );
  const headers = new Headers(rendered.headers);
  headers.set("X-Rgo-Preview-Path", page);
  headers.set("Cache-Control", "no-store");
  return new Response(rendered.body, {
    status: rendered.status,
    statusText: rendered.statusText,
    headers,
  });
}

export const onRequest = defineMiddleware(async (context, next) => {
  const isPreview =
    context.request.method === "POST" &&
    context.url.pathname === "/_preview" &&
    context.request.headers.get("x-rgo-preview") === "1" &&
    isVault();
  const response = isPreview ? await preview(context, next) : await next();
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
