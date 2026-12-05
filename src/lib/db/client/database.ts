// What a query returns and how a table is described, shared by the chart
// renderer (render.ts, charts.ts) and the /stats rows the server sends.
import type { SqlValue } from "sql.js";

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
