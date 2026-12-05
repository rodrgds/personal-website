// Where a piece of a page is edited in Directus, written on it as
// data-directus (the format of @directus/visual-editing): Directus' visual
// editor outlines it, and admin mode (src/lib/admin.ts) adds a pencil to
// it. A singleton's item is left out.
export function editAttr(
  collection: string,
  item?: string,
  fields?: string[],
): string {
  return [
    `collection:${collection}`,
    item ? `item:${item}` : "",
    fields?.length ? `fields:${fields.join(",")}` : "",
  ]
    .filter(Boolean)
    .join(";");
}
