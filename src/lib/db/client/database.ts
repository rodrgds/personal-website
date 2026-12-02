import initSqlJs from "sql.js";
import type { Database, SqlValue } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

import { checkStageColumns, parsePipeline } from "./pipeline";
import type { Pipeline, Problem } from "./pipeline";
import { didYouMean } from "./suggest";

export interface ColumnInfo {
  name: string;
  type: string;
  description: string;
  primaryKey: boolean;
  /** The column this one points at, from REFERENCES. */
  references: { table: string; column: string } | null;
}

export interface TableInfo {
  name: string;
  type: "table" | "view";
  description: string;
  columns: ColumnInfo[];
}

export interface QueryResult {
  columns: string[];
  rows: SqlValue[][];
  ms: number;
}

import { FUNCTIONS } from "./functions";

export { FUNCTIONS };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDate(value: SqlValue): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (!match) return null;
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
}

function isoWeek(date: Date): string {
  const day = (date.getUTCDay() + 6) % 7;
  const thursday = new Date(date.getTime() + (3 - day) * 86400000);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.floor((thursday.getTime() - yearStart) / 604800000) + 1;
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function registerFunctions(db: Database): void {
  db.create_function("month", (d: SqlValue) =>
    /^\d{4}-\d{2}/.test(String(d)) ? String(d).slice(0, 7) : null,
  );
  db.create_function("year", (d: SqlValue) =>
    /^\d{4}/.test(String(d)) ? String(d).slice(0, 4) : null,
  );
  db.create_function("week", (d: SqlValue) => {
    const date = parseDate(d);
    return date ? isoWeek(date) : null;
  });
  db.create_function("weekday", (d: SqlValue) => {
    const date = parseDate(d);
    return date ? (WEEKDAYS[date.getUTCDay()] ?? null) : null;
  });
  db.create_function("days_ago", (n: SqlValue) => {
    const days = Number(n);
    if (!Number.isFinite(days)) return null;
    return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  });
}

export async function openDatabase(url: string): Promise<Database> {
  const [SQL, response] = await Promise.all([
    initSqlJs({ locateFile: () => wasmUrl }),
    fetch(url),
  ]);
  if (!response.ok)
    throw new Error(`Could not download the database (${response.status}).`);
  const db = new SQL.Database(new Uint8Array(await response.arrayBuffer()));
  registerFunctions(db);
  db.run("PRAGMA query_only = ON");
  return db;
}

function text(value: SqlValue | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

export interface SchemaInfo {
  tables: TableInfo[];
  generatedAt: string;
}

export function readSchema(db: Database): SchemaInfo {
  const docs = new Map<string, string>();
  const docRows =
    db.exec("SELECT name, coalesce(column_name, ''), description FROM _docs")[0]
      ?.values ?? [];
  for (const [name, column, description] of docRows) {
    docs.set(`${text(name)}.${text(column)}`, text(description));
  }
  const objects =
    db.exec(
      "SELECT name, type FROM sqlite_schema WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY type DESC, name",
    )[0]?.values ?? [];
  const tables = objects.map(([nameValue, typeValue]): TableInfo => {
    const name = text(nameValue);
    const info =
      db.exec("SELECT name, type, pk FROM pragma_table_info(?)", [name])[0]
        ?.values ?? [];
    const keys = new Map(
      (
        db.exec(
          'SELECT "from", "table", "to" FROM pragma_foreign_key_list(?)',
          [name],
        )[0]?.values ?? []
      ).map(([from, table, to]) => [
        text(from),
        { table: text(table), column: text(to) || "id" },
      ]),
    );
    return {
      name,
      type: typeValue === "view" ? "view" : "table",
      description: docs.get(`${name}.`) ?? "",
      columns: info.map(([column, type, pk]) => ({
        name: text(column),
        type: text(type),
        description: docs.get(`${name}.${text(column)}`) ?? "",
        primaryKey: Number(pk) > 0,
        references: keys.get(text(column)) ?? null,
      })),
    };
  });
  const generated = db.exec(
    "SELECT value FROM _meta WHERE key = 'generated_at'",
  )[0]?.values[0]?.[0];
  return { tables, generatedAt: text(generated) };
}

const READ_ONLY_START = /^(select|with|values|explain)\b/i;

function stripLeadingComments(sql: string): string {
  return sql.replace(/^(\s+|--[^\n]*\n?|\/\*[\s\S]*?\*\/)+/, "");
}

export interface Analysis {
  pipeline: Pipeline;
  columns: string[];
  problems: Problem[];
}

/** Everything checkable without running the query. */
export function analyze(
  db: Database,
  text: string,
  tables: TableInfo[],
): Analysis {
  const pipeline = parsePipeline(text);
  const problems = [...pipeline.problems];
  let columns: string[] = [];
  const sqlEnd = pipeline.sql.length;
  const whole = { from: 0, to: Math.max(1, sqlEnd) };
  if (pipeline.sql === "") {
    return { pipeline, columns, problems };
  }
  if (!READ_ONLY_START.test(stripLeadingComments(pipeline.sql))) {
    problems.push({
      ...whole,
      message:
        "Only read-only queries are allowed (SELECT, WITH, VALUES, EXPLAIN).",
    });
    return { pipeline, columns, problems };
  }
  try {
    let count = 0;
    for (const statement of db.iterateStatements(pipeline.sql)) {
      count++;
      if (count === 1) columns = statement.getColumnNames();
      statement.free();
    }
    if (count > 1) {
      problems.push({ ...whole, message: "Only one statement at a time." });
    }
  } catch (error) {
    problems.push(
      sqliteProblem(
        error instanceof Error ? error : new Error(String(error)),
        pipeline.sql,
        tables,
      ),
    );
    return { pipeline, columns, problems };
  }
  for (const stage of pipeline.stages) {
    problems.push(...checkStageColumns(stage, columns));
  }
  return { pipeline, columns, problems };
}

function sqliteProblem(
  error: Error,
  sql: string,
  tables: TableInfo[],
): Problem {
  const message = error.message;
  const whole = { from: 0, to: Math.max(1, sql.length) };
  const match = /no such (column|table|function): ([^\s]+)/i.exec(message);
  if (!match) return { ...whole, message: message.replace(/^Error: /, "") };
  const kind = (match[1] ?? "").toLowerCase();
  const wanted = match[2] ?? "";
  const bare = wanted.includes(".")
    ? (wanted.split(".").pop() ?? wanted)
    : wanted;
  let candidates: string[];
  if (kind === "table") candidates = tables.map((table) => table.name);
  else if (kind === "function") candidates = FUNCTIONS.map((fn) => fn.name);
  else {
    const mentioned = tables.filter((table) =>
      new RegExp(`\\b${table.name}\\b`, "i").test(sql),
    );
    const scope = mentioned.length > 0 ? mentioned : tables;
    candidates = [
      ...new Set(
        scope.flatMap((table) => table.columns.map((column) => column.name)),
      ),
    ];
  }
  const guess = didYouMean(bare, candidates);
  const index = sql.toLowerCase().indexOf(bare.toLowerCase());
  const range = index >= 0 ? { from: index, to: index + bare.length } : whole;
  return {
    ...range,
    message: `${message.replace(/^Error: /, "")}.${guess ? ` Did you mean ${guess}?` : ""}`,
  };
}

export function runQuery(db: Database, sql: string): QueryResult {
  const started = performance.now();
  const statement = db.prepare(sql);
  try {
    const columns = statement.getColumnNames();
    const rows: SqlValue[][] = [];
    while (statement.step()) rows.push(statement.get());
    return { columns, rows, ms: performance.now() - started };
  } finally {
    statement.free();
  }
}
