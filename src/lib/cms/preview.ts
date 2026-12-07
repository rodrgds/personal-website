// Drafts on the site: the CMS's live preview and preview button open a page
// with `?preview=<token>`, signed with SITE_REFRESH_SECRET
// (cms/src/site.ts). Such a request reads the document's latest draft,
// uncached, and the page is neither cached nor indexed.

import { readPreviewToken, type PreviewTarget } from "../../../cms/src/site";

/** The secret the CMS shares with the site (refresh hook, preview links). */
export function siteSecret(): string {
  return (
    process.env.SITE_REFRESH_SECRET ?? import.meta.env.SITE_REFRESH_SECRET ?? ""
  );
}

/** What this request previews, or null for an ordinary visit. */
export function previewOf(url: URL, headers: Headers): PreviewTarget | null {
  const token = url.searchParams.get("preview");
  const secret = siteSecret();
  const target = token && secret ? readPreviewToken(secret, token) : null;
  if (target) {
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Robots-Tag", "noindex");
  }
  return target;
}
