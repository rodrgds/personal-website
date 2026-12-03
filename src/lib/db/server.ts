// The public database, built from Directus at most every ten minutes and kept
// in memory. /cv, /uses, /faves and /stats query it on the server;
// its bytes are no longer served (the /db explorer is parked in src/pages/_db).

import { gzipSync } from "node:zlib";
import type { Database, SqlValue } from "sql.js";

import { registerFunctions } from "./client/functions";
import { buildPublicDatabase, sql } from "./export";

const FRESH_MS = 10 * 60 * 1000;

export interface PublicDatabase {
  bytes: Uint8Array<ArrayBuffer>;
  gzip: Uint8Array<ArrayBuffer>;
  etag: string;
  at: number;
  db: Database;
}

let current: PublicDatabase | undefined;
let building: Promise<PublicDatabase> | undefined;

async function rebuild(): Promise<PublicDatabase> {
  const bytes = new Uint8Array(await buildPublicDatabase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const SQL = await sql();
  const db = new SQL.Database(bytes);
  registerFunctions(db);
  db.run("PRAGMA query_only = ON");
  const next: PublicDatabase = {
    bytes,
    // About a fifth of the size; most of it is text.
    gzip: new Uint8Array(gzipSync(bytes, { level: 9 })),
    etag: `"${Buffer.from(digest).toString("hex").slice(0, 32)}"`,
    at: Date.now(),
    db,
  };
  current?.db.close();
  current = next;
  return next;
}

function refresh(): Promise<PublicDatabase> {
  building ??= rebuild().finally(() => {
    building = undefined;
  });
  return building;
}

/** The latest copy; a stale one is served while a new one builds. */
export async function getPublicDatabase(): Promise<PublicDatabase> {
  if (!current) return refresh();
  if (Date.now() - current.at > FRESH_MS) {
    refresh().catch((error: Error) =>
      console.error("[db] rebuild failed", error),
    );
  }
  return current;
}

/** Rows of a read-only query as objects. */
export async function queryPublicDatabase(
  query: string,
  params: SqlValue[] = [],
): Promise<Array<Record<string, SqlValue>>> {
  const { db } = await getPublicDatabase();
  const statement = db.prepare(query, params);
  const rows: Array<Record<string, SqlValue>> = [];
  try {
    while (statement.step()) rows.push(statement.getAsObject());
  } finally {
    statement.free();
  }
  return rows;
}

/** A column value as text, or null. */
export function textOf(value: SqlValue | undefined): string | null {
  return value === null || value === undefined ? null : String(value);
}
