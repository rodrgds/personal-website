// Small readers for Payload field values, shared by the content loaders.

/** A relation as Payload sends it: the id at depth 0, the related document
 * at depth 1. */
type Relation = number | string | { id: number | string } | null | undefined;

/** A relation's id as text. */
export function relationId(value: Relation): string | null {
  if (value === null || value === undefined) return null;
  const id = value instanceof Object ? value.id : value;
  return id === "" ? null : String(id);
}

/** The texts of a Payload list field (rows of `{ text }`), in order. */
export function texts(
  value: Array<{ text?: string | null }> | null | undefined,
): string[] {
  return (value ?? []).flatMap((item) =>
    item.text?.trim() ? [item.text] : [],
  );
}

/** YYYY-MM-DD of a Payload date. Dates are stored in UTC: the admin picks
 * noon and the Directus import midnight, so the UTC day is the one chosen. */
export function dayOf(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}
