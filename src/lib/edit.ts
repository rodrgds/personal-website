// Where a piece of a page is edited, as a link: written on an element as
// data-edit, which admin mode (src/lib/admin.ts) gives a pencil, as
// data-edit-new on a list for its "+", or as an `edit` pair of
// BaseHead.astro. From Payload the links go to its admin; from the vault
// (CONTENT_SOURCE=vault) they open the note in rgo-app.
import { APP_URL, CMS_ADMIN_URL } from "../config";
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

/** A link rgo-app opens: `file` is a note, or a folder under site/ for its
 * page (`faves`); `new` starts an entry in that folder. On a Mac admin mode
 * turns it into the same rgo-app:// link, for the installed app. */
function app(key: "file" | "new", value: string): string {
  return `${APP_URL}/?${key}=${encodeURIComponent(value)}`;
}

function folderOf(collection: string): string {
  return FOLDERS.get(collection) ?? collection;
}

/** The link to edit a record, or its list when `record` is left out. */
export function editPath(collection: string, record?: Editable): string {
  if (isVault()) {
    const global = GLOBALS.get(collection);
    return app("file", global ?? record?.notePath ?? folderOf(collection));
  }
  if (GLOBALS.has(collection)) return `${CMS_ADMIN_URL}/globals/${collection}`;
  return record === undefined
    ? `${CMS_ADMIN_URL}/collections/${collection}`
    : `${CMS_ADMIN_URL}/collections/${collection}/${record.cmsId}`;
}

/** The link to create a record in a collection. */
export function newPath(collection: string): string {
  return isVault()
    ? app("new", folderOf(collection))
    : `${CMS_ADMIN_URL}/collections/${collection}/create`;
}
