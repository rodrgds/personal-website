// A copy of Payload's SQLite database (cms.db) read back as the documents
// Payload's REST API returns, at depth 0 or 1. The vault migration and its
// parity check read content through this, never production.

import { Database } from "bun:sqlite";

import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../../src/lib/json";

export interface Doc extends JsonObject {
  id: number;
}

const camel = (name: string): string =>
  name.replace(/(?<!^)_([a-z])/g, (_, letter: string) => letter.toUpperCase());

const BOOLEANS = new Set([
  "unlisted",
  "featured",
  "hidden",
  "referral",
  "primary",
  "generateSlug",
]);

/** Relation columns (`logo_id`) by collection, as field names (`logo`). */
const RELATIONS = new Map([
  ["posts", ["coverImage"]],
  ["cv-entries", ["logo", "image", "cover"]],
  ["faves", ["image"]],
  ["uses", ["logo", "parent"]],
  ["socials", ["logo"]],
  ["homepage", ["image"]],
  ["media", ["darkVariant", "folder"]],
]);

const TABLES = new Map([
  ["posts", "posts"],
  ["cv-entries", "cv_entries"],
  ["cv-skills", "cv_skills"],
  ["faves", "faves"],
  ["uses", "uses"],
  ["socials", "socials"],
  ["media", "media"],
]);

const RICH_TEXT = new Map([
  ["posts", ["body"]],
  ["cv-entries", ["body"]],
  ["homepage", ["bio", "about"]],
]);

export class PayloadDb {
  private readonly db: Database;
  private readonly cache = new Map<string, Doc[]>();

  constructor(path: string) {
    this.db = new Database(path, { readonly: true });
  }

  private rows(sql: string, ...params: Array<string | number>): JsonObject[] {
    // SAFETY: bun:sqlite returns each row as an object of its column values;
    // these tables hold text, numbers and nulls only, no blobs.
    return this.db.query(sql).all(...params) as JsonObject[];
  }

  /** Every live document of a collection at depth 0, in `_order` when it
   * has one (Payload's drag order) and by id otherwise. */
  docs(collection: string): Doc[] {
    const cached = this.cache.get(collection);
    if (cached) return cached;
    const table = TABLES.get(collection);
    if (!table) throw new Error(`unknown collection ${collection}`);
    const columns = new Set(
      this.rows(`select name from pragma_table_info('${table}')`).map((row) =>
        String(row.name),
      ),
    );
    const where = columns.has("deleted_at") ? "where deleted_at is null" : "";
    const order = columns.has("_order") ? "order by _order, id" : "order by id";
    const docs = this.rows(`select * from ${table} ${where} ${order}`).map(
      (row) => this.docOf(collection, table, row),
    );
    this.cache.set(collection, docs);
    return docs;
  }

  homepage(): Doc {
    const [row] = this.rows("select * from homepage limit 1");
    if (!row) throw new Error("no homepage");
    return this.docOf("homepage", "homepage", row);
  }

  private docOf(collection: string, table: string, row: JsonObject): Doc {
    const doc: Doc = { id: Number(row.id) };
    const relations = RELATIONS.get(collection) ?? [];
    const richText = RICH_TEXT.get(collection) ?? [];
    for (const [column, value] of Object.entries(row)) {
      if (column === "id") continue;
      const relation = column.endsWith("_id")
        ? camel(column.slice(0, -3))
        : null;
      if (relation && relations.includes(relation)) {
        doc[relation] = isJsonNumber(value) ? value : null;
        continue;
      }
      const key = camel(column);
      if (BOOLEANS.has(key)) doc[key] = value === null ? null : value === 1;
      else if (richText.includes(key)) {
        // SAFETY: Payload stores rich text as JSON text; JSON.parse yields
        // JSON values.
        doc[key] = isJsonString(value)
          ? (JSON.parse(value) as JsonValue)
          : null;
      } else doc[key] = value;
    }
    const id = doc.id;
    const hasTexts = this.tableExists(`${table}_texts`);
    const texts = (path: string): string[] =>
      hasTexts
        ? this.rows(
            `select text from ${table}_texts where parent_id = ? and path = ? order by "order"`,
            id,
            path,
          ).map((item) => String(item.text))
        : [];
    const list = (name: string, fields: string[]): JsonObject[] =>
      this.rows(
        `select id, ${fields.join(", ")} from ${table}_${name} where _parent_id = ? order by _order`,
        id,
      );
    switch (collection) {
      case "posts":
        doc.tags = texts("tags");
        break;
      case "cv-entries":
        doc.tags = texts("tags");
        doc.bullets = list("bullets", ["text"]);
        doc.activities = list("activities", ["text"]);
        doc.related = this.rows(
          `select cv_entries_id from cv_entries_rels where parent_id = ? and path = 'related' order by "order"`,
          id,
        ).map((item) => Number(item.cv_entries_id));
        break;
      case "cv-skills":
        doc.items = list("items", ["text"]);
        break;
      case "faves":
        doc.categories = texts("categories");
        doc.favoriteEpisodes = list("favorite_episodes", ["number", "title"]);
        break;
      default:
    }
    return doc;
  }

  private tableExists(name: string): boolean {
    return (
      this.rows("select 1 from sqlite_master where name = ?", name).length > 0
    );
  }

  /** A media document by id, as depth 1 populates a relation. */
  media(id: JsonValue | undefined): Doc | null {
    if (!isJsonNumber(id)) return null;
    return this.docs("media").find((doc) => doc.id === id) ?? null;
  }

  folderName(id: JsonValue | undefined): string | null {
    if (!isJsonNumber(id)) return null;
    const [row] = this.rows(
      "select name from payload_folders where id = ?",
      id,
    );
    return row ? String(row.name) : null;
  }

  /** A document at depth 1: relations and rich text uploads filled in. */
  populate(collection: string, doc: Doc): Doc {
    const out: Doc = { ...doc };
    for (const field of RELATIONS.get(collection) ?? []) {
      if (field === "parent" || field === "folder") continue;
      if (isJsonNumber(out[field])) out[field] = this.media(out[field]);
    }
    if (collection === "media" && isJsonNumber(out.folder)) {
      out.folder = { id: out.folder, name: this.folderName(out.folder) };
    }
    for (const field of RICH_TEXT.get(collection) ?? []) {
      const value = out[field];
      if (value) out[field] = this.populateRichText(structuredClone(value));
    }
    return out;
  }

  private populateRichText(node: JsonValue): JsonValue {
    if (Array.isArray(node)) {
      return node.map((item) => this.populateRichText(item));
    }
    if (!isJsonObject(node)) return node;
    if (node.type === "upload" && isJsonNumber(node.value)) {
      node.value = this.media(node.value);
    }
    const fields = node.fields;
    if (
      isJsonObject(fields) &&
      (node.type === "block" || node.type === "inlineBlock")
    ) {
      if (fields.blockType === "logo" && isJsonNumber(fields.file)) {
        fields.file = this.media(fields.file);
      }
      if (fields.blockType === "gallery" && Array.isArray(fields.items)) {
        for (const item of fields.items.filter(isJsonObject)) {
          if (isJsonNumber(item.image)) item.image = this.media(item.image);
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key !== "value" && (Array.isArray(value) || isJsonObject(value))) {
        node[key] = this.populateRichText(value);
      }
    }
    return node;
  }
}
