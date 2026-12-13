// Where a piece of a page is edited, as a link: written on an element as
// data-edit, which admin mode (src/lib/admin.ts) gives a pencil, as
// data-edit-new on a list for its "+", or as an `edit` pair of
// BaseHead.astro. From Payload the links go to its admin; from the vault
// (CONTENT_SOURCE=vault) they open the note in Obsidian through the
// rgo-site plugin (obsidian://rgo-site, obsidian-plugin/).
import { CMS_ADMIN_URL, OBSIDIAN_VAULT } from "../config";
import { isVault } from "./vault/store";

/** A record to edit: its Payload id and, from the vault, its note's path
 * under the snapshot root (`site/posts/fonts-i-use.md`). */
export interface Editable {
  cmsId: number;
  notePath?: string;
}

/** Payload's singletons, and the note each one is in the vault. */
const GLOBALS = new Map([["homepage", "site/pages/home.md"]]);

/** Payload collections and their folder under site/ in the vault. */
const FOLDERS = new Map([
  ["posts", "posts"],
  ["cv-entries", "cv"],
  ["faves", "faves"],
  ["uses", "uses"],
  ["socials", "socials"],
]);

/** The Bases dashboard of each vault folder, for "edit faves" and such. */
const BASES = new Map([
  ["posts", "Posts"],
  ["cv", "CV"],
  ["faves", "Faves"],
  ["uses", "Uses"],
]);

/** obsidian://rgo-site?vault=…&action=…&<key>=…, the plugin's contract. */
function obsidian(action: "open" | "new", key: string, value: string): string {
  const vault = encodeURIComponent(OBSIDIAN_VAULT);
  return `obsidian://rgo-site?vault=${vault}&action=${action}&${key}=${encodeURIComponent(value)}`;
}

function folderOf(collection: string): string {
  return FOLDERS.get(collection) ?? collection;
}

/** The link to edit a record, or its list when `record` is left out. */
export function editPath(collection: string, record?: Editable): string {
  if (isVault()) {
    const global = GLOBALS.get(collection);
    if (global) return obsidian("open", "path", global);
    if (record?.notePath) return obsidian("open", "path", record.notePath);
    const folder = folderOf(collection);
    const base = BASES.get(folder);
    return obsidian(
      "open",
      "path",
      base ? `site/bases/${base}.base` : `site/${folder}`,
    );
  }
  if (GLOBALS.has(collection)) return `${CMS_ADMIN_URL}/globals/${collection}`;
  return record === undefined
    ? `${CMS_ADMIN_URL}/collections/${collection}`
    : `${CMS_ADMIN_URL}/collections/${collection}/${record.cmsId}`;
}

/** The link to create a record in a collection. */
export function newPath(collection: string): string {
  return isVault()
    ? obsidian("new", "collection", folderOf(collection))
    : `${CMS_ADMIN_URL}/collections/${collection}/create`;
}
