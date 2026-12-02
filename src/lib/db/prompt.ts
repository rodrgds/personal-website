// The public database described for a language model: every table and view
// with its columns, their notes and, for short text columns with few values,
// the values themselves (so "my favourite films" finds kind = 'movies').

import type { SqlValue } from "sql.js";

import { FUNCTIONS } from "./client/functions";
import { COMMANDS } from "./client/pipeline";
import { getPublicDatabase } from "./server";

const MAX_VALUES = 12;

let cached: { etag: string; text: string } | undefined;

function text(value: SqlValue | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

export async function describePublicDatabase(): Promise<string> {
  const { db, etag } = await getPublicDatabase();
  if (cached?.etag === etag) return cached.text;

  const rows = (query: string, params: SqlValue[] = []): SqlValue[][] =>
    db.exec(query, params)[0]?.values ?? [];
  const docs = new Map(
    rows("SELECT name, coalesce(column_name, ''), description FROM _docs").map(
      ([name, column, description]) => [
        `${text(name)}.${text(column)}`,
        text(description),
      ],
    ),
  );
  const objects = rows(
    "SELECT name, type FROM sqlite_schema WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_%' ESCAPE '\\' ORDER BY type DESC, name",
  );

  const lines: string[] = [];
  for (const [nameValue, type] of objects) {
    const name = text(nameValue);
    const note = docs.get(`${name}.`);
    lines.push(`${type} ${name}${note ? `: ${note}` : ""}`);
    for (const [columnValue, columnType] of rows(
      "SELECT name, type FROM pragma_table_info(?)",
      [name],
    )) {
      const column = text(columnValue);
      let line = `  ${column} ${text(columnType).toLowerCase() || "any"}`;
      const columnNote = docs.get(`${name}.${column}`);
      if (columnNote) line += ` - ${columnNote}`;
      if (/text|^$/i.test(text(columnType))) {
        const values = rows(
          `SELECT DISTINCT "${column}" FROM "${name}" WHERE "${column}" IS NOT NULL AND length("${column}") <= 24 LIMIT ${MAX_VALUES + 1}`,
        ).map(([value]) => text(value));
        const total = text(
          rows(`SELECT count(DISTINCT "${column}") FROM "${name}"`)[0]?.[0],
        );
        if (
          values.length > 0 &&
          values.length <= MAX_VALUES &&
          String(values.length) === total
        ) {
          line += ` [values: ${values.map((value) => `'${value}'`).join(", ")}]`;
        }
      }
      lines.push(line);
    }
  }

  const functions = FUNCTIONS.map((fn) => `  ${fn.usage} - ${fn.info}`);
  const commands = [...COMMANDS.values()].map(
    (spec) => `  ${spec.usage} - ${spec.info}`,
  );
  const description = [
    "TABLES AND VIEWS",
    ...lines,
    "",
    "EXTRA SQL FUNCTIONS",
    ...functions,
    "",
    "CHART COMMANDS (optional, after the query: |> COMMAND(args))",
    ...commands,
  ].join("\n");
  cached = { etag, text: description };
  return description;
}
