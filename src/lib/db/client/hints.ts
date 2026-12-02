import type { Database, SqlValue } from "sql.js";

import type { QueryResult, TableInfo } from "./database";

/** A key another table's row can be looked up by. */
export interface Link {
  table: string;
  column: string;
}

/** How the results table shows one column. */
export interface ColumnHint {
  /** A few repeated values: coloured chips. */
  chip: boolean;
  /** Values (or a JSON list of them) that point at another row. */
  link: Link | null;
}

/**
 * JSON list columns whose items are keys of another table. SQLite's
 * REFERENCES cannot say this, so they are listed here.
 */
const LIST_LINKS = new Map<string, Link>([
  ["related", { table: "cv", column: "id" }],
]);

const DATE_OR_NUMBER = /^(\d{4}-\d{2}|-?\d+(\.\d+)?$)/;

/**
 * Columns that hold a few repeated values in every table they appear in,
 * like `kind` or `set_type`. Read once from the database.
 */
export function enumColumns(db: Database, tables: TableInfo[]): Set<string> {
  const verdicts = new Map<string, boolean>();
  for (const table of tables) {
    if (table.type !== "table" || table.name.startsWith("_")) continue;
    for (const column of table.columns) {
      if (column.primaryKey || column.references) continue;
      if (!/text/i.test(column.type)) continue;
      const name = `"${column.name.replaceAll('"', '""')}"`;
      const row = db.exec(
        `SELECT count(DISTINCT ${name}), count(${name}), max(length(${name})),
          sum(${name} LIKE '[%' OR ${name} GLOB '[0-9]*')
         FROM "${table.name}"`,
      )[0]?.values[0];
      const [distinct, count, longest, odd] = (row ?? []).map(Number);
      const isEnum =
        (distinct ?? 0) > 0 &&
        (distinct ?? 0) <= 20 &&
        (count ?? 0) >= 3 * (distinct ?? 0) &&
        (longest ?? 99) <= 24 &&
        (odd ?? 1) === 0;
      const key = column.name.toLowerCase();
      verdicts.set(key, (verdicts.get(key) ?? true) && isEnum);
    }
  }
  return new Set(
    [...verdicts].filter(([, isEnum]) => isEnum).map(([name]) => name),
  );
}

/** Text values: sql.js gives numbers, text, bytes or null. */
function isText(value: SqlValue): value is string {
  return (
    value !== null && !(value instanceof Uint8Array) && !Number.isFinite(value)
  );
}

function looksLikeEnum(values: SqlValue[]): boolean {
  const strings = values.filter(isText);
  if (strings.length < 4) return false;
  if (strings.length !== values.filter((value) => value !== null).length)
    return false;
  if (strings.some((value) => value.length > 16 || DATE_OR_NUMBER.test(value)))
    return false;
  const distinct = new Set(strings).size;
  return distinct <= 7 && strings.length >= 2 * distinct;
}

export function columnHints(
  result: QueryResult,
  sql: string,
  tables: TableInfo[],
  enums: Set<string>,
): ColumnHint[] {
  const words = new Set(sql.toLowerCase().match(/[a-z_][a-z0-9_]*/g) ?? []);
  const used = tables.filter((table) => words.has(table.name.toLowerCase()));
  return result.columns.map((name, index) => {
    const key = name.toLowerCase();
    let link: Link | null = null;
    for (const table of used) {
      const column = table.columns.find((c) => c.name.toLowerCase() === key);
      if (column?.references) link = column.references;
    }
    const listLink = LIST_LINKS.get(key);
    if (!link && listLink && words.has(listLink.table)) link = listLink;
    const values = result.rows.map((row) => row[index] ?? null);
    const chip =
      !link &&
      (enums.has(key) || looksLikeEnum(values)) &&
      values.every((value) => value === null || isText(value));
    return { chip, link };
  });
}

/** The query that shows the row a link points at. */
export function linkQuery(link: Link, value: string): string {
  return `SELECT * FROM ${link.table} WHERE ${link.column} = '${value.replaceAll("'", "''")}'`;
}

/** A palette colour: a hue, and how saturated it is (1 full, 0 grey). */
export interface Colour {
  hue: number;
  sat: number;
}

/**
 * The colours chips and charts use: blue, orange, green, red, dark yellow,
 * teal, slate and olive. No pinks or purples.
 */
export const COLOURS: Colour[] = [
  { hue: 215, sat: 1 },
  { hue: 28, sat: 1 },
  { hue: 140, sat: 1 },
  { hue: 0, sat: 1 },
  { hue: 45, sat: 1 },
  { hue: 185, sat: 1 },
  { hue: 215, sat: 0.18 },
  { hue: 80, sat: 1 },
];

/** A stable colour for a value, so the same word is always the same colour. */
export function colourOf(text: string): Colour {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return COLOURS[(hash >>> 0) % COLOURS.length] ?? { hue: 215, sat: 1 };
}

/** Sets the CSS variables the chip and chart styles colour themselves by. */
export function paint(node: HTMLElement | SVGElement, colour: Colour): void {
  node.style.setProperty("--h", String(colour.hue));
  node.style.setProperty("--sat", String(colour.sat));
}
