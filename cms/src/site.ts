// What the CMS and the site (src/lib/cms/) agree on: where each document
// shows, and the signed links that open a draft on the site. The site
// imports this file, so it stays plain TypeScript with no Payload imports.

import { createHmac, timingSafeEqual } from "node:crypto";

export const SITE_URL = "https://rgo.pt";

/** The site's tab icon: the home photo cut round (src/pages/favicon.png.ts). */
export const SITE_ICON = `${SITE_URL}/favicon.png`;

/** What can be previewed: a post or CV entry by id, or the homepage. */
export type PreviewTarget =
  | { kind: "posts" | "cv-entries"; id: number }
  | { kind: "homepage" };

/** The page a document shows on. A draft without a slug yet gets a
 * stand-in; its preview link names the document anyway. */
export function pathOf(target: PreviewTarget, slug?: string | null): string {
  if (target.kind === "homepage") return "/";
  const segment = slug || `draft-${target.id}`;
  return target.kind === "posts" ? `/posts/${segment}` : `/cv/${segment}`;
}

/** Preview links last a day; the admin makes a new one on each load. */
const PREVIEW_MS = 24 * 60 * 60 * 1000;

function targetText(target: PreviewTarget): string {
  return target.kind === "homepage"
    ? "homepage"
    : `${target.kind}:${target.id}`;
}

function sign(secret: string, text: string): string {
  return createHmac("sha256", secret)
    .update(`preview|${text}`)
    .digest("base64url");
}

/** The `?preview=` value that lets the site render this target's draft. */
export function previewToken(
  secret: string,
  target: PreviewTarget,
  now = Date.now(),
): string {
  const text = `${targetText(target)}|${now + PREVIEW_MS}`;
  return `${text}|${sign(secret, text)}`;
}

/** The target a `?preview=` value names, or null when it is not one this
 * secret signed or it has expired. */
export function readPreviewToken(
  secret: string,
  token: string,
  now = Date.now(),
): PreviewTarget | null {
  const parts = token.split("|");
  if (parts.length !== 3) return null;
  const [name = "", expires = "", signature = ""] = parts;
  const text = `${name}|${expires}`;
  const expected = Buffer.from(sign(secret, text));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null;
  }
  if (!(Number(expires) > now)) return null;
  if (name === "homepage") return { kind: "homepage" };
  const [kind, id] = name.split(":");
  if ((kind === "posts" || kind === "cv-entries") && Number(id) > 0) {
    return { kind, id: Number(id) };
  }
  return null;
}
