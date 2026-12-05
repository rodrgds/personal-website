// Admin mode: links from the page in view to where it is edited in
// Directus. /admin turns it on for this browser by storing the Directus
// address under "admin". Pages name their records in <meta name="edit">
// (the `edit` prop of BaseHead.astro) for the bar at the bottom; items
// carry data-directus (src/lib/edit.ts) and get a pencil, and lists carry
// data-directus-new="<collection>" and get a "+" for a new one. It only
// links; editing happens in Directus.
//
// Inside Directus' visual editor (the site in its frame) the same
// data-directus marks become editable there, and a save reloads the page.
import { DIRECTUS_PUBLIC_URL } from "../config";
import { icon, type IconName } from "./icons";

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

function button(
  href: string,
  label: string,
  glyph: IconName,
): HTMLAnchorElement {
  const anchor = link(href, "");
  anchor.className = "admin-edit";
  anchor.setAttribute("aria-label", label);
  anchor.title = label;
  anchor.append(icon(glyph));
  return anchor;
}

/** "collection:uses;item:vscode;fields:name" as its parts. */
function parse(value: string): Map<string, string> {
  return new Map(
    value.split(";").map((part) => {
      const at = part.indexOf(":");
      return [part.slice(0, at), part.slice(at + 1)];
    }),
  );
}

function addButtons(base: string): void {
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-directus]",
  )) {
    if (element.querySelector(":scope > .admin-edit")) continue;
    const parts = parse(element.dataset.directus ?? "");
    const collection = parts.get("collection");
    if (!collection) continue;
    const item = parts.get("item");
    const path = item
      ? `${collection}/${encodeURIComponent(item)}`
      : collection;
    element.append(
      button(`${base}/admin/content/${path}`, `Edit in Directus`, "pencil"),
    );
  }
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-directus-new]",
  )) {
    const collection = element.dataset.directusNew;
    if (!collection || element.querySelector(":scope > .admin-edit")) continue;
    element.append(
      button(
        `${base}/admin/content/${collection}/+`,
        "New in Directus",
        "plus",
      ),
    );
  }
}

/** The bar's links for the page as it is now (the edit meta changes when
 * a CV entry swaps in place). */
function fillBar(bar: HTMLElement, base: string): void {
  const links: HTMLAnchorElement[] = [];
  for (const [label, path] of targets()) {
    const verb = path.endsWith("/+") ? "new" : "edit";
    links.push(link(`${base}/admin/content/${path}`, `${verb} ${label}`));
  }
  links.push(link(`${base}/admin/content/posts/+`, "new post"));
  const off = document.createElement("a");
  off.href = "/admin";
  off.className = "off";
  off.textContent = "admin";
  bar.replaceChildren(...links, off);
}

const base = stored();
if (base && window.self === window.top) {
  document.documentElement.classList.add("admin");
  addButtons(base);
  const bar = document.createElement("nav");
  bar.className = "admin-bar";
  bar.setAttribute("aria-label", "Edit in Directus");
  fillBar(bar, base);
  document.body.append(bar);
  // CV entries swap in place (src/lib/cv-flip.ts): the new column's items
  // get their pencils and the bar its links.
  document.addEventListener("page:swap", () => {
    addButtons(base);
    fillBar(bar, base);
  });
}

if (window.self !== window.top) {
  void import("@directus/visual-editing").then(({ apply }) =>
    apply({
      directusUrl: DIRECTUS_PUBLIC_URL,
      // The save also refreshed the site (src/pages/api/refresh.ts); the
      // reload waits for that copy.
      onSaved: () => window.location.reload(),
    }),
  );
}
