// rgo.sqlite: a public, read-only copy of the site's data for /db. Only the
// tables and columns listed here leave Directus; sync internals, drafts and
// Directus' own tables never do.

import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import initSqlJs, { type Database, type SqlValue } from "sql.js";

import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { PUBLIC_TABLES, VIEWS, type PublicTable } from "./schema";

type Row = Record<string, SqlValue>;

async function readAll(
  collection: string,
  fields: string[],
  filter?: JsonObject,
): Promise<JsonObject[]> {
  return getPersonalDataDirectus().request<JsonObject[]>(
    `/items/${collection}`,
    {
      query: {
        fields: fields.join(","),
        filter,
        limit: -1,
      },
    },
  );
}

const text = (value: JsonValue | undefined): string | null =>
  value === undefined || value === null || value === "" ? null : String(value);
const num = (value: JsonValue | undefined): number | null =>
  isJsonNumber(value) && Number.isFinite(value) ? value : null;
const bool = (value: JsonValue | undefined): number => (value ? 1 : 0);
const json = (value: JsonValue | undefined): string | null =>
  value === undefined || value === null ? null : JSON.stringify(value);
const media = (id: JsonValue | undefined): string | null =>
  isJsonString(id) && id ? `https://rgo.pt/media/${id}` : null;

// Last.fm returns this generic star icon when a track has no cover art.
const LASTFM_PLACEHOLDER = "2a96cbd8b46e442fc41c2b86b821562f";

const coverImage = (value: JsonValue | undefined): string | null => {
  const url = text(value);
  return url && !url.includes(LASTFM_PLACEHOLDER) ? url : null;
};

const records = (value: JsonValue | undefined): JsonObject[] =>
  Array.isArray(value)
    ? value.filter((item) => item !== undefined && isJsonObject(item))
    : [];

/** Every table's rows, read from Directus and shaped for SQL. */
async function loadRows(): Promise<Record<string, Row[]>> {
  const [
    posts,
    pages,
    cv,
    faves,
    uses,
    socials,
    scrobbles,
    workouts,
    templates,
    routines,
    health,
    sleep,
    watched,
    contributions,
    thoughts,
  ] = await Promise.all([
    readAll("posts", ["*"], { status: { _eq: "published" } }),
    readAll("pages", ["*"]),
    readAll("cv_entries", ["*"]),
    readAll("faves", ["*"]),
    readAll("uses", ["*"]),
    readAll("socials", ["*"]),
    readAll("music_scrobbles", [
      "played_at",
      "artist",
      "track",
      "album",
      "image_url",
      "url",
    ]),
    readAll("workouts", ["*"], { deleted_at: { _null: true } }),
    readAll("exercise_templates", ["*"]),
    readAll("routines", ["id", "title", "folder_title"]),
    readAll("health_days", ["date", "steps", "sleep_minutes"]),
    readAll("sleep_sessions", ["date", "session_end_time", "duration_seconds"]),
    readAll("watch_history", ["*"]),
    readAll("contributions", ["source", "date", "count"]),
    readAll("thoughts", ["*"]),
  ]);

  // Two sleep apps can log the same night, so sessions overlap or repeat.
  // Keep one copy of each, and count a day's sleep as the time they cover.
  const sessions = [
    ...new Map(
      sleep.map((row) => {
        const session = {
          date: text(row.date),
          ended_at: text(row.session_end_time),
          minutes: Math.round((num(row.duration_seconds) ?? 0) / 60),
        };
        return [`${session.ended_at}|${session.minutes}`, session] as const;
      }),
    ).values(),
  ];
  const nights = new Map<string, [number, number][]>();
  for (const session of sessions) {
    const end = Date.parse(session.ended_at ?? "");
    if (!session.date || !Number.isFinite(end)) continue;
    const spans = nights.get(session.date) ?? [];
    spans.push([end - session.minutes * 60_000, end]);
    nights.set(session.date, spans);
  }
  const sleptOn = new Map<string, number>();
  for (const [date, spans] of nights) {
    spans.sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let reach = -Infinity;
    for (const [start, end] of spans) {
      covered += Math.max(0, end - Math.max(start, reach));
      reach = Math.max(reach, end);
    }
    sleptOn.set(date, Math.round(covered / 60_000));
  }

  const muscles = new Map(
    templates.map((template) => [
      String(template.id),
      text(template.primary_muscle_group),
    ]),
  );
  const routineTitles = new Map(
    routines.map((routine) => [String(routine.id), text(routine.title)]),
  );

  const sets: Row[] = [];
  for (const workout of workouts) {
    const payload =
      workout.payload && isJsonObject(workout.payload) ? workout.payload : {};
    for (const exercise of records(payload.exercises)) {
      const templateId = text(exercise.exercise_template_id);
      for (const set of records(exercise.sets)) {
        sets.push({
          workout_id: String(workout.id),
          started_at: text(workout.start_time),
          exercise_index: num(exercise.index),
          exercise: text(exercise.title),
          exercise_id: templateId,
          primary_muscle: templateId ? (muscles.get(templateId) ?? null) : null,
          set_index: num(set.index),
          set_type: text(set.type),
          weight_kg: num(set.weight_kg),
          reps: num(set.reps),
          distance_m: num(set.distance_meters) || null,
          duration_s: num(set.duration_seconds),
          rpe: num(set.rpe),
        });
      }
    }
  }

  return {
    posts: posts.map((row) => ({
      id: String(row.id),
      title: text(row.title),
      description: text(row.description),
      published_at: text(row.published_at),
      updated_at: text(row.updated_at),
      tags: json(row.tags),
      body: text(row.body),
    })),
    pages: pages.map((row) => ({
      id: String(row.id),
      title: text(row.title),
      body: text(row.body),
    })),
    cv: cv.map((row) => ({
      id: String(row.id),
      kind: text(row.kind),
      name: text(row.name),
      short: text(row.short),
      tagline: text(row.tagline),
      role: text(row.role),
      area: text(row.area),
      org: text(row.org),
      org_short: text(row.org_short),
      employment_type: text(row.employment_type),
      category: text(row.category),
      status: text(row.status),
      location: text(row.location),
      start_date: text(row.start_date),
      end_date: text(row.end_date),
      grade: text(row.grade),
      url: text(row.url),
      repo: text(row.repo),
      logo_url: media(row.logo),
      cover_url: media(row.cover),
      featured: bool(row.featured),
      tags: json(row.tags),
      bullets: json(row.bullets),
      related: json(row.related),
      body: text(row.body),
    })),
    faves: faves.map((row) => ({
      id: String(row.id),
      kind: text(row.kind),
      title: text(row.title),
      creator: text(row.creator),
      year: text(row.year),
      rating: num(row.rating),
      url: text(row.url),
      tmdb_id: num(row.tmdb_id),
      image_url: media(row.image) ?? text(row.image_url),
      icon: text(row.icon),
      comment: text(row.comment),
      categories: json(row.categories),
      sort: num(row.sort),
    })),
    uses: uses.map((row) => ({
      id: String(row.id),
      section: text(row.section),
      subsection: text(row.subsection),
      parent: text(row.parent),
      name: text(row.name),
      url: text(row.url),
      description: text(row.description),
      logo_url: media(row.logo),
      referral: bool(row.referral),
      sort: num(row.sort),
    })),
    socials: socials.map((row) => ({
      id: String(row.id),
      label: text(row.label),
      handle: text(row.handle),
      url: text(row.url),
      logo_url: media(row.logo),
      is_primary: bool(row.primary),
    })),
    scrobbles: scrobbles.map((row) => ({
      played_at: text(row.played_at),
      artist: text(row.artist),
      track: text(row.track),
      album: text(row.album),
      image_url: coverImage(row.image_url),
      url: text(row.url),
    })),
    workouts: workouts.map((row) => ({
      id: String(row.id),
      title: text(row.title),
      routine: routineTitles.get(String(row.routine_id)) ?? null,
      started_at: text(row.start_time),
      ended_at: text(row.end_time),
      duration_minutes: num(row.duration_minutes),
    })),
    workout_sets: sets,
    exercises: templates.map((row) => ({
      id: String(row.id),
      title: text(row.title),
      primary_muscle: text(row.primary_muscle_group),
      secondary_muscles: json(row.secondary_muscle_groups),
      is_custom: bool(row.is_custom),
    })),
    health_days: health.map((row) => {
      const date = text(row.date);
      return {
        date,
        steps: num(row.steps),
        // The phone sends sleep as sessions; a day's total is their sum.
        sleep_minutes:
          num(row.sleep_minutes) ?? (date ? sleptOn.get(date) : null) ?? null,
      };
    }),
    sleep_sessions: sessions,
    watch_history: watched.map((row) => ({
      id: String(row.id),
      kind: text(row.kind),
      title: text(row.title),
      show_title: text(row.show_title),
      season: num(row.season),
      episode: num(row.episode),
      year: num(row.year),
      watched_at: text(row.watched_at),
      watched_at_unknown: bool(row.watched_at_unknown),
      is_backfill: bool(row.is_backfill),
      plays: num(row.plays),
      tmdb_id: num(row.tmdb_id),
      poster_url: text(row.poster_url),
    })),
    contributions: contributions.map((row) => ({
      source: text(row.source),
      date: text(row.date),
      count: num(row.count),
    })),
    thoughts: thoughts.map((row) => ({
      id: String(row.id),
      text: text(row.text),
      published_at: text(row.published_at),
      url: text(row.url),
      is_reply: row.reply_to ? 1 : 0,
      likes: num(row.likes),
      reposts: num(row.reposts),
      replies: num(row.replies),
      images: json(row.images),
    })),
  };
}

function insert(db: Database, definition: PublicTable, rows: Row[]): void {
  const table = definition.name;
  const columns = definition.columns.map(([name]) => name);
  const statement = db.prepare(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns
      .map(() => "?")
      .join(", ")})`,
  );
  for (const row of rows) {
    statement.run(columns.map((column) => row[column] ?? null));
  }
  statement.free();
}

let sqlModule: ReturnType<typeof initSqlJs> | undefined;

/** sql.js, loaded once per process. */
export function sql(): ReturnType<typeof initSqlJs> {
  sqlModule ??= (async () => {
    const require = createRequire(import.meta.url);
    const wasm = await readFile(require.resolve("sql.js/dist/sql-wasm.wasm"));
    return initSqlJs({ wasmBinary: new Uint8Array(wasm).buffer });
  })();
  return sqlModule;
}

/** The two bookkeeping tables describe themselves too. */
const SELF_DOCS: Array<[string, string | null, string]> = [
  ["_docs", null, "What every table, view and column means."],
  ["_docs", "name", "Table or view"],
  ["_docs", "column_name", "Column; NULL for the table itself"],
  ["_docs", "description", "What it holds"],
  ["_meta", null, "Facts about this copy of the database."],
  ["_meta", "key", "generated_at or source"],
  ["_meta", "value", "When it was built, and where it comes from"],
];

/** Build the whole database in memory and return its bytes. */
export async function buildPublicDatabase(): Promise<Uint8Array> {
  const [SQL, rows] = await Promise.all([sql(), loadRows()]);
  const db = new SQL.Database();
  try {
    db.run("BEGIN");
    for (const definition of PUBLIC_TABLES) {
      const table = definition.name;
      db.run(
        `CREATE TABLE ${table} (${definition.columns
          .map(([name, type]) => `${name} ${type}`)
          .join(", ")})`,
      );
      insert(db, definition, rows[table] ?? []);
      for (const index of definition.indexes ?? []) {
        db.run(
          `CREATE INDEX ${table}_${index.join("_")} ON ${table} (${index.join(", ")})`,
        );
      }
    }
    for (const view of VIEWS) db.run(`CREATE VIEW ${view.name} AS ${view.sql}`);

    // What each table and column means, for the /db sidebar and completion.
    db.run(
      "CREATE TABLE _docs (name TEXT NOT NULL, column_name TEXT, description TEXT NOT NULL)",
    );
    const doc = db.prepare("INSERT INTO _docs VALUES (?, ?, ?)");
    for (const definition of PUBLIC_TABLES) {
      const table = definition.name;
      doc.run([table, null, definition.description]);
      for (const [name, , description] of definition.columns) {
        if (description) doc.run([table, name, description]);
      }
    }
    for (const view of VIEWS) doc.run([view.name, null, view.description]);
    for (const [name, column, description] of SELF_DOCS)
      doc.run([name, column, description]);
    doc.free();
    db.run("CREATE TABLE _meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
    db.run("INSERT INTO _meta VALUES ('generated_at', ?), ('source', ?)", [
      new Date().toISOString(),
      "https://rgo.pt/db",
    ]);
    db.run("COMMIT");
    db.run("VACUUM");
    return db.export();
  } finally {
    db.close();
  }
}
