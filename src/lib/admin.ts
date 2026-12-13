// Admin mode: links from the page in view to where it is edited in the CMS
// (Payload's admin). /admin turns it on for this browser by storing the admin
// address under "admin". Pages name their records in <meta name="edit"> (the
// `edit` prop of BaseHead.astro) for the bar at the bottom; items carry
// data-edit (src/lib/edit.ts) and get a pencil, and lists carry
// data-edit-new="<collection>" and get a "+" for a new one. It only links;
// editing happens in the CMS.
import { CMS_ADMIN_URL } from "../config";
import { newPath } from "./edit";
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

function addButtons(base: string): void {
  for (const element of document.querySelectorAll<HTMLElement>("[data-edit]")) {
    if (element.querySelector(":scope > .admin-edit")) continue;
    const path = element.dataset.edit;
    if (!path) continue;
    element.append(button(`${base}/${path}`, "Edit in the CMS", "pencil"));
  }
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-edit-new]",
  )) {
    const collection = element.dataset.editNew;
    if (!collection || element.querySelector(":scope > .admin-edit")) continue;
    element.append(
      button(`${base}/${newPath(collection)}`, "New in the CMS", "plus"),
    );
  }
}

/** The bar's links for the page as it is now (the edit meta changes when
 * a CV entry swaps in place). */
function fillBar(bar: HTMLElement, base: string): void {
  const links: HTMLAnchorElement[] = [];
  for (const [label, path] of targets()) {
    const verb = path.endsWith("/create") ? "new" : "edit";
    links.push(link(`${base}/${path}`, `${verb} ${label}`));
  }
  links.push(link(`${base}/${newPath("posts")}`, "new post"));
  const off = document.createElement("a");
  off.href = "/admin";
  off.className = "off";
  off.textContent = "admin";
  bar.replaceChildren(...links, off);
}

// The stored value only switches admin mode on; the links always go to the
// current CMS address, so a value kept from the Directus days still works.
const editedElsewhere =
  document.querySelector('meta[name="cms-edit"][content="off"]') !== null;
if (stored() && !editedElsewhere && window.self === window.top) {
  const base = CMS_ADMIN_URL;
  document.documentElement.classList.add("admin");
  addButtons(base);
  const bar = document.createElement("nav");
  bar.className = "admin-bar";
  bar.setAttribute("aria-label", "Edit in the CMS");
  fillBar(bar, base);
  document.body.append(bar);
  // CV entries swap in place (src/lib/cv-flip.ts): the new column's items
  // get their pencils and the bar its links.
  document.addEventListener("page:swap", () => {
    addButtons(base);
    fillBar(bar, base);
  });
}
