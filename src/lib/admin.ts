// Admin mode: links from the page in view to where it is edited in
// Directus. /admin turns it on for this browser by storing the Directus
// address under "admin"; pages name their records in <meta name="edit">
// (the `edit` prop of BaseHead.astro). It only links; editing happens in
// Directus.
const KEY = "admin";

function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function targets(): [string, string][] {
  const content = document
    .querySelector<HTMLMetaElement>('meta[name="edit"]')
    ?.getAttribute("content");
  if (!content) return [];
  // SAFETY: BaseHead.astro writes this meta from its typed `edit` prop.
  return JSON.parse(content) as [string, string][];
}

function link(href: string, label: string): HTMLAnchorElement {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.textContent = label;
  anchor.target = "_blank";
  anchor.rel = "noopener";
  return anchor;
}

const base = stored();
if (base) {
  const bar = document.createElement("nav");
  bar.className = "admin-bar";
  bar.setAttribute("aria-label", "Edit in Directus");
  for (const [label, path] of targets()) {
    bar.append(link(`${base}/admin/content/${path}`, `edit ${label}`));
  }
  bar.append(link(`${base}/admin/content/posts/+`, "new post"));
  const off = document.createElement("a");
  off.href = "/admin";
  off.className = "off";
  off.textContent = "admin";
  bar.append(off);
  document.body.append(bar);
}
