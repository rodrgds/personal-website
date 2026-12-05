// The public database, built from Directus at most every ten minutes and kept
// in memory. /cv, /uses, /faves and /stats query it on the server;
// its bytes are no longer served (the /db explorer is parked in src/pages/_db).
// Each build is also kept on disk: after a restart the last one serves at
// once while a fresh one builds (building takes several seconds).

import type { Database, SqlValue } from "sql.js";

import { readCache, writeCache } from "../disk-cache";
import { registerFunctions } from "./client/functions";
import { buildPublicDatabase, sql } from "./export";

const SNAPSHOT = "public-db.sqlite";

const FRESH_MS = 10 * 60 * 1000;
const WAIT_MS = 8000;

export interface PublicDatabase {
  bytes: Uint8Array<ArrayBuffer>;
  etag: string;
  /** When its data was read from Directus. */
  at: number;
  db: Database;
}

let current: PublicDatabase | undefined;
let building: Promise<PublicDatabase> | undefined;

async function open(
  bytes: Uint8Array<ArrayBuffer>,
  at: number,
): Promise<PublicDatabase> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const SQL = await sql();
  const db = new SQL.Database(bytes);
  registerFunctions(db);
  db.run("PRAGMA query_only = ON");
  return {
    bytes,
    etag: `"${Buffer.from(digest).toString("hex").slice(0, 32)}"`,
    at,
    db,
  };
}

async function rebuild(): Promise<PublicDatabase> {
  const bytes = new Uint8Array(await buildPublicDatabase());
  const next = await open(bytes, Date.now());
  current?.db.close();
  current = next;
  void writeCache(SNAPSHOT, bytes);
  return next;
}

/** The copy kept on disk, made current, or a fresh build if there is none. */
let restoring: Promise<PublicDatabase> | undefined;
async function restore(): Promise<PublicDatabase> {
  const saved = await readCache(SNAPSHOT);
  if (!saved) return refresh();
  try {
    const restored = await open(saved.data, saved.at);
    current ??= restored;
    if (current !== restored) restored.db.close();
    return current;
  } catch (error) {
    console.error("[db] the saved copy did not open", error);
    return refresh();
  }
}

function refresh(): Promise<PublicDatabase> {
  building ??= rebuild().finally(() => {
    building = undefined;
  });
  return building;
}

// A rebuild asked for after an edit in Directus. Pages wait for it, so
// the page reloaded after saving shows the change. An edit during a
// rebuild queues one more, since that rebuild may have read before it.
let forced: Promise<PublicDatabase> | undefined;
let again = false;

export function rebuildPublicDatabase(): void {
  if (forced) {
    again = true;
    return;
  }
  forced = (building ?? Promise.resolve())
    .catch(() => undefined)
    .then(() => refresh())
    .catch((error: Error) => {
      console.error("[db] rebuild failed", error);
      if (!current) throw error;
      return current;
    })
    .finally(() => {
      forced = undefined;
      if (again) {
        again = false;
        rebuildPublicDatabase();
      }
    });
}

/** The latest copy; a stale one is served while a new one builds, unless
 * an edit asked for this one. */
export async function getPublicDatabase(): Promise<PublicDatabase> {
  // Up to a few seconds; past that the last copy, as it would be anyway.
  if (forced && current) {
    const last = current;
    return Promise.race([
      forced,
      new Promise<PublicDatabase>((resolve) => {
        setTimeout(() => resolve(last), WAIT_MS);
      }),
    ]);
  }
  if (forced) return forced;
  if (!current) {
    restoring ??= restore().catch((error: Error) => {
      restoring = undefined;
      throw error;
    });
    await restoring;
  }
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
