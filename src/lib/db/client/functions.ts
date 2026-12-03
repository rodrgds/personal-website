// SQL helpers the /db page adds to SQLite (registered on both server and client).
// No browser APIs here: the server reads this list and validates /api/db-query.

import type { Database, SqlValue } from "sql.js";
import { clockNow } from "../clock";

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

export function registerFunctions(db: Database): void {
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
    return new Date(clockNow() - days * 86400000).toISOString().slice(0, 10);
  });
}

export const FUNCTIONS = [
  {
    name: "month",
    usage: "month(d)",
    info: "'YYYY-MM' of a date or timestamp.",
  },
  { name: "year", usage: "year(d)", info: "'YYYY' of a date or timestamp." },
  { name: "week", usage: "week(d)", info: "ISO week, 'YYYY-Www'." },
  {
    name: "days_ago",
    usage: "days_ago(n)",
    info: "'YYYY-MM-DD' of today (the database's date) minus n days.",
  },
  { name: "weekday", usage: "weekday(d)", info: "'Mon' to 'Sun'." },
];

/** SQLite's built-in functions that are useful on this database. */
export const SQLITE_FUNCTIONS: [string, string, string][] = [
  ["count", "count(x) or count(*)", "Number of rows, or of non-null x."],
  ["sum", "sum(x)", "Sum of x."],
  ["total", "total(x)", "Sum of x as a real, 0.0 for no rows."],
  ["avg", "avg(x)", "Average of x."],
  ["min", "min(x, ...)", "Smallest value (aggregate with one argument)."],
  ["max", "max(x, ...)", "Largest value (aggregate with one argument)."],
  ["group_concat", "group_concat(x, sep)", "Values joined into one string."],
  ["abs", "abs(x)", "Absolute value."],
  ["round", "round(x, digits)", "x rounded to digits places."],
  ["coalesce", "coalesce(x, y, ...)", "The first non-null argument."],
  ["ifnull", "ifnull(x, y)", "x, or y when x is null."],
  ["nullif", "nullif(x, y)", "Null when x = y, else x."],
  ["iif", "iif(cond, then, else)", "then when cond is true, else else."],
  ["length", "length(x)", "Characters in a string."],
  ["lower", "lower(x)", "Lower case."],
  ["upper", "upper(x)", "Upper case."],
  ["trim", "trim(x)", "x without surrounding spaces."],
  ["substr", "substr(x, start, length)", "Part of a string, from 1."],
  ["instr", "instr(x, y)", "Position of y in x, 0 if absent."],
  ["replace", "replace(x, from, to)", "Every from in x replaced by to."],
  ["concat", "concat(x, ...)", "Arguments joined, nulls skipped."],
  ["printf", "printf(format, ...)", "Formatted string, as in C."],
  ["typeof", "typeof(x)", "'null', 'integer', 'real', 'text' or 'blob'."],
  ["random", "random()", "A random integer."],
  ["date", "date(d, modifiers...)", "'YYYY-MM-DD'; date('now') is today."],
  ["time", "time(d, modifiers...)", "'HH:MM:SS'."],
  ["datetime", "datetime(d, modifiers...)", "'YYYY-MM-DD HH:MM:SS'."],
  ["strftime", "strftime(format, d)", "Date formatted with % codes."],
  ["julianday", "julianday(d)", "Days since 4714 BC; subtract for gaps."],
  ["unixepoch", "unixepoch(d)", "Seconds since 1970."],
  ["json_extract", "json_extract(json, path)", "Value at a path, like '$.a'."],
  ["json_array_length", "json_array_length(json)", "Items in a JSON array."],
  ["row_number", "row_number() OVER (...)", "Row's number in its window."],
  ["rank", "rank() OVER (...)", "Rank with gaps for ties."],
  ["dense_rank", "dense_rank() OVER (...)", "Rank without gaps."],
  ["lag", "lag(x, n) OVER (...)", "x from n rows before."],
  ["lead", "lead(x, n) OVER (...)", "x from n rows after."],
  ["first_value", "first_value(x) OVER (...)", "x in the window's first row."],
  ["last_value", "last_value(x) OVER (...)", "x in the window's last row."],
];
