// Admin mode: links from the page in view to where it is edited, Payload's
// admin or, with the vault source, the note in rgo-app (src/lib/edit.ts
// builds the links on the server). /admin turns it on for this browser by
// storing the admin address under "admin". Pages name their records in
// <meta name="edit"> (the `edit` prop of BaseHead.astro) for the bar at the
// bottom; items carry data-edit and get a pencil, and lists carry
// data-edit-new and get a "+" for a new one. It only links; editing happens
// in the CMS or in the app.
import { APP_URL } from "../config";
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

// The app is installed on Macs; an iPad calls itself one but has touch.
// Everything else opens the web version.
const HAS_APP = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;

/** Whether a link goes to rgo-app rather than the CMS. */
function toApp(href: string): boolean {
  return href.startsWith(`${APP_URL}/`);
}

function link(href: string, label: string): HTMLAnchorElement {
  const anchor = document.createElement("a");
  const installed = HAS_APP && toApp(href);
  anchor.href = installed
    ? href.replace(`${APP_URL}/`, "rgo-app://open")
    : href;
  anchor.textContent = label;
  // rgo-app:// opens the app: a new tab would stay blank.
  if (!installed) {
    anchor.target = "_blank";
    anchor.rel = "noopener";
  }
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

/** Where the links go, for their labels. */
function editor(href: string): string {
  return toApp(href) ? "rgo-app" : "the CMS";
}

/** Whether a link from newPath() creates a record rather than edits one. */
function createsNew(href: string): boolean {
  return href.endsWith("/create") || /[?&]new=/.test(href);
}

function addButtons(): void {
  for (const element of document.querySelectorAll<HTMLElement>("[data-edit]")) {
    if (element.querySelector(":scope > .admin-edit")) continue;
    const href = element.dataset.edit;
    if (!href) continue;
    element.append(button(href, `Edit in ${editor(href)}`, "pencil"));
  }
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-edit-new]",
  )) {
    const href = element.dataset.editNew;
    if (!href || element.querySelector(":scope > .admin-edit")) continue;
    element.append(button(href, `New in ${editor(href)}`, "plus"));
  }
}

/** The bar's links for the page as it is now (the edit meta changes when
 * a CV entry swaps in place). */
function fillBar(bar: HTMLElement): void {
  const links: HTMLAnchorElement[] = [];
  for (const [label, href] of targets()) {
    links.push(link(href, `${createsNew(href) ? "new" : "edit"} ${label}`));
  }
  const off = document.createElement("a");
  off.href = "/admin";
  off.className = "off";
  off.textContent = "admin";
  bar.replaceChildren(...links, off);
}

// The stored value only switches admin mode on; the links are the page's
// own, so a value kept from the Directus days still works.
if (stored() && window.self === window.top) {
  document.documentElement.classList.add("admin");
  addButtons();
  const bar = document.createElement("nav");
  bar.className = "admin-bar";
  bar.setAttribute("aria-label", "Edit this page");
  fillBar(bar);
  document.body.append(bar);
  // CV entries swap in place (src/lib/cv-flip.ts): the new column's items
  // get their pencils and the bar its links.
  document.addEventListener("page:swap", () => {
    addButtons();
    fillBar(bar);
  });
}
