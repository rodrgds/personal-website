// Where a piece of a page is edited in the CMS, as a path under Payload's
// admin: written on an element as data-edit, which admin mode
// (src/lib/admin.ts) gives a pencil, or as an `edit` pair of BaseHead.astro.
// `id` is the record's Payload id (`cmsId`); a singleton has none.
const GLOBALS = new Set(["homepage"]);

/** The admin path to edit a record, or its list when `id` is left out. */
export function editPath(collection: string, id?: number): string {
  if (GLOBALS.has(collection)) return `globals/${collection}`;
  return id === undefined
    ? `collections/${collection}`
    : `collections/${collection}/${id}`;
}

/** The admin path to create a record in a collection. */
export function newPath(collection: string): string {
  return `collections/${collection}/create`;
}
