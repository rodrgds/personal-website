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
import { isMusic } from "./music";
import { DELAY_DAYS, PUBLIC_TABLES, VIEWS, type PublicTable } from "./schema";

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

/** WMO weather codes, as Open-Meteo reports them, in plain words. */
function weatherCondition(code: number | null): string | null {
  if (code === null) return null;
  if (code <= 1) return "clear";
  if (code <= 3) return "cloudy";
  if (code <= 48) return "fog";
  if (code <= 57) return "drizzle";
  if (code <= 67 || (code >= 80 && code <= 82)) return "rain";
  if (code <= 86) return "snow";
  return "storm";
}

const LISBON_MINUTE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Lisbon",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A timestamp as Porto's wall clock, YYYY-MM-DD HH:MM. */
function lisbonMinute(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = LISBON_MINUTE.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}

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
    githubRepos,
    githubCommits,
    thoughts,
    recordings,
    titles,
    weather,
    heartRate,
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
      "recording_mbid",
    ]),
    readAll("workouts", ["*"], { deleted_at: { _null: true } }),
    readAll("exercise_templates", ["*"]),
    readAll("routines", ["id", "title", "folder_title"]),
    readAll("health_days", [
      "date",
      "steps",
      "sleep_minutes",
      "resting_hr",
      "avg_hr",
      "min_hr",
      "max_hr",
      "hrv_ms",
      "respiratory_rate",
      "distance_m",
      "active_calories",
      "total_calories",
      "weight_kg",
      "body_fat_pct",
      "vo2_max",
    ]),
    readAll("sleep_sessions", [
      "date",
      "session_start_time",
      "session_end_time",
      "duration_seconds",
      "deep_seconds",
      "rem_seconds",
      "light_seconds",
      "awake_seconds",
      "data_origin",
    ]),
    readAll("watch_history", ["*"]),
    readAll("contributions", ["source", "date", "count"]),
    readAll("github_repos", ["*"]),
    readAll("github_commits", [
      "sha",
      "repo",
      "committed_at",
      "message",
      "additions",
      "deletions",
      "changed_files",
      "language",
    ]),
    readAll("thoughts", ["*"]),
    readAll("music_recordings", ["*"]),
    readAll("tmdb_titles", ["*"]),
    readAll("weather_days", ["*"]),
    readAll("heart_rate", ["time", "bpm", "min_bpm", "max_bpm"]),
  ]);

  const musicRows = scrobbles.filter((row) =>
    isMusic(text(row.artist), text(row.track)),
  );
  const songIds = new Set(
    recordings
      .filter((row) => text(row.title) !== null)
      .map((row) => String(row.id)),
  );

  const stageMinutes = (value: JsonValue | undefined): number | null => {
    const seconds = num(value);
    return seconds === null ? null : Math.round(seconds / 60);
  };

  // Two sleep apps can log the same night, so sessions overlap or repeat.
  // Keep one copy of each (preferring a copy with stage details), and count a
  // day's sleep as the time they cover.
  interface SleepSessionRow {
    date: string | null;
    started_at: string | null;
    ended_at: string | null;
    minutes: number;
    deep_minutes: number | null;
    rem_minutes: number | null;
    light_minutes: number | null;
    awake_minutes: number | null;
    data_origin: string | null;
  }
  const sessionByKey = new Map<string, SleepSessionRow>();
  for (const row of sleep) {
    const durationSec = num(row.duration_seconds) ?? 0;
    const endedAt = text(row.session_end_time);
    const endMs = endedAt ? Date.parse(endedAt) : Number.NaN;
    const startedAt =
      text(row.session_start_time) ??
      (Number.isFinite(endMs)
        ? new Date(endMs - durationSec * 1_000).toISOString()
        : null);
    const session: SleepSessionRow = {
      date: text(row.date),
      started_at: startedAt,
      ended_at: endedAt,
      minutes: Math.round(durationSec / 60),
      deep_minutes: stageMinutes(row.deep_seconds),
      rem_minutes: stageMinutes(row.rem_seconds),
      light_minutes: stageMinutes(row.light_seconds),
      awake_minutes: stageMinutes(row.awake_seconds),
      data_origin: text(row.data_origin),
    };
    const key = `${session.ended_at}|${session.minutes}`;
    const prev = sessionByKey.get(key);
    const hasStages =
      session.deep_minutes !== null ||
      session.rem_minutes !== null ||
      session.light_minutes !== null;
    const prevHasStages =
      prev !== undefined &&
      (prev.deep_minutes !== null ||
        prev.rem_minutes !== null ||
        prev.light_minutes !== null);
    if (!prev || (hasStages && !prevHasStages)) {
      sessionByKey.set(key, session);
    }
  }
  const sessions = [...sessionByKey.values()];

  const nights = new Map<string, [number, number][]>();
  // Group staged sleep totals by (date, origin) so overlapping apps never double-count stages.
  const stagesByDateOrigin = new Map<
    string,
    Map<
      string,
      { deep: number; rem: number; light: number; awake: number; total: number }
    >
  >();
  for (const session of sessions) {
    const end = Date.parse(session.ended_at ?? "");
    if (!session.date || !Number.isFinite(end)) continue;
    const spans = nights.get(session.date) ?? [];
    spans.push([end - session.minutes * 60_000, end]);
    nights.set(session.date, spans);

    if (
      session.deep_minutes !== null ||
      session.rem_minutes !== null ||
      session.light_minutes !== null
    ) {
      const origin = session.data_origin ?? "";
      let byOrigin = stagesByDateOrigin.get(session.date);
      if (!byOrigin) {
        byOrigin = new Map();
        stagesByDateOrigin.set(session.date, byOrigin);
      }
      const bucket = byOrigin.get(origin) ?? {
        deep: 0,
        rem: 0,
        light: 0,
        awake: 0,
        total: 0,
      };
      bucket.deep += session.deep_minutes ?? 0;
      bucket.rem += session.rem_minutes ?? 0;
      bucket.light += session.light_minutes ?? 0;
      bucket.awake += session.awake_minutes ?? 0;
      bucket.total +=
        (session.deep_minutes ?? 0) +
        (session.rem_minutes ?? 0) +
        (session.light_minutes ?? 0);
      byOrigin.set(origin, bucket);
    }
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
  const dailyStages = new Map<
    string,
    { deep: number; rem: number; light: number; awake: number }
  >();
  for (const [date, byOrigin] of stagesByDateOrigin) {
    let best:
      | {
          deep: number;
          rem: number;
          light: number;
          awake: number;
          total: number;
        }
      | undefined;
    for (const candidate of byOrigin.values()) {
      if (!best || candidate.total > best.total) best = candidate;
    }
    if (best) dailyStages.set(date, best);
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
  const routineSplits = new Map(
    routines.map((routine) => [String(routine.id), text(routine.folder_title)]),
  );

  const repoLanguages: Row[] = [];
  for (const repo of githubRepos) {
    const name = text(repo.name);
    if (!name || !repo.languages || !isJsonObject(repo.languages)) continue;
    for (const [language, rawBytes] of Object.entries(repo.languages)) {
      const bytes = num(rawBytes);
      if (bytes !== null && bytes > 0) {
        repoLanguages.push({ repo: name, language, bytes });
      }
    }
  }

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
    scrobbles: musicRows.map((row) => {
      const song = text(row.recording_mbid);
      return {
        played_at: text(row.played_at),
        artist: text(row.artist),
        track: text(row.track),
        album: text(row.album),
        image_url: coverImage(row.image_url),
        url: text(row.url),
        song_id: song && songIds.has(song) ? song : null,
      };
    }),
    songs: (() => {
      const played = new Set(musicRows.map((row) => text(row.recording_mbid)));
      return recordings
        .filter(
          (row) => songIds.has(String(row.id)) && played.has(String(row.id)),
        )
        .map((row) => {
          const release = text(row.release_date);
          const year = release ? Number(release.slice(0, 4)) : Number.NaN;
          return {
            id: String(row.id),
            title: text(row.title),
            artist: text(row.artist),
            length_seconds: num(row.length_seconds),
            release_date: release,
            release_year: Number.isInteger(year) ? year : null,
            genres: json(row.genres),
            genre: text(row.genre),
            genre_family: text(row.genre_family),
            artist_area: text(row.artist_area),
            artist_type: text(row.artist_type),
            global_listeners: num(row.global_listeners),
            global_listens: num(row.global_listens),
          };
        });
    })(),
    workouts: workouts.map((row) => ({
      id: String(row.id),
      title: text(row.title),
      routine: routineTitles.get(String(row.routine_id)) ?? null,
      split: routineSplits.get(String(row.routine_id)) ?? null,
      description: text(row.description),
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
      const stage = date ? dailyStages.get(date) : undefined;
      return {
        date,
        steps: num(row.steps),
        // The phone sends sleep as sessions; a day's total is their sum.
        sleep_minutes:
          num(row.sleep_minutes) ?? (date ? sleptOn.get(date) : null) ?? null,
        deep_sleep_minutes: stage ? stage.deep : null,
        rem_sleep_minutes: stage ? stage.rem : null,
        light_sleep_minutes: stage ? stage.light : null,
        awake_sleep_minutes: stage ? stage.awake : null,
        resting_hr: num(row.resting_hr),
        avg_hr: num(row.avg_hr),
        min_hr: num(row.min_hr),
        max_hr: num(row.max_hr),
        hrv_ms: num(row.hrv_ms),
        respiratory_rate: num(row.respiratory_rate),
        distance_m: num(row.distance_m),
        active_calories: num(row.active_calories),
        total_calories: num(row.total_calories),
        weight_kg: num(row.weight_kg),
        body_fat_pct: num(row.body_fat_pct),
        vo2_max: num(row.vo2_max),
      };
    }),
    sleep_sessions: sessions.map((session) => ({ ...session })),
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
      rating: num(row.rating),
      tmdb_id: num(row.tmdb_id),
      poster_url: text(row.poster_url),
      title_id: text(row.title_id),
      runtime_minutes: num(row.runtime_minutes),
    })),
    titles: titles.map((row) => ({
      id: String(row.id),
      kind: text(row.kind),
      title: text(row.title),
      release_year: num(row.release_year),
      genres: json(row.genres),
      genre: text(row.genre),
      countries: json(row.countries),
      language: text(row.language),
      runtime_minutes: num(row.runtime_minutes),
    })),
    weather: weather.map((row) => ({
      date: text(row.date),
      temp_max_c: num(row.temp_max_c),
      temp_min_c: num(row.temp_min_c),
      temp_mean_c: num(row.temp_mean_c),
      rain_mm: num(row.rain_mm),
      rain_hours: num(row.rain_hours),
      sunshine_hours: num(row.sunshine_hours),
      daylight_hours: num(row.daylight_hours),
      wind_max_kmh: num(row.wind_max_kmh),
      condition: weatherCondition(num(row.weather_code)),
      sunrise: text(row.sunrise),
      sunset: text(row.sunset),
    })),
    heart_rate: heartRate.map((row) => {
      const time = text(row.time);
      return {
        time: time ? new Date(time).toISOString() : null,
        local_time: time ? lisbonMinute(time) : null,
        bpm: num(row.bpm),
        min_bpm: num(row.min_bpm),
        max_bpm: num(row.max_bpm),
      };
    }),
    contributions: contributions.map((row) => ({
      source: text(row.source),
      date: text(row.date),
      count: num(row.count),
    })),
    repos: githubRepos.map((row) => ({
      name: text(row.name),
      description: text(row.description),
      primary_language: text(row.primary_language),
      stars: num(row.stars),
      forks: num(row.forks),
      is_fork: bool(row.is_fork),
      is_archived: bool(row.is_archived),
      created_at: text(row.created_at),
      pushed_at: text(row.pushed_at),
      url: text(row.url),
    })),
    repo_languages: repoLanguages,
    commits: githubCommits.map((row) => ({
      sha: text(row.sha),
      repo: text(row.repo),
      committed_at: text(row.committed_at),
      message: text(row.message),
      additions: num(row.additions),
      deletions: num(row.deletions),
      changed_files: num(row.changed_files),
      language: text(row.language),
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
  ["_meta", "key", "generated_at, as_of or source"],
  [
    "_meta",
    "value",
    "When it was built, the moment synced data stops (the clock /db runs on), and where it comes from",
  ],
];

/** Build the whole database in memory and return its bytes. */
export async function buildPublicDatabase(): Promise<Uint8Array> {
  const [SQL, rows] = await Promise.all([sql(), loadRows()]);
  const db = new SQL.Database();
  // Synced rows from the last DELAY_DAYS stay out (see DELAY_DAYS).
  const asOf = new Date(Date.now() - DELAY_DAYS * 86_400_000).toISOString();
  const cutoff = { time: asOf, date: asOf.slice(0, 10) };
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
      if (definition.delayed) {
        const [column, kind] = definition.delayed;
        db.run(`DELETE FROM ${table} WHERE ${column} >= ?`, [cutoff[kind]]);
      }
      for (const index of definition.indexes ?? []) {
        db.run(
          `CREATE INDEX ${table}_${index.join("_")} ON ${table} (${index.join(", ")})`,
        );
      }
    }
    // Songs and titles only heard or watched since then would give it away.
    db.run(
      "DELETE FROM songs WHERE id NOT IN (SELECT song_id FROM scrobbles WHERE song_id IS NOT NULL)",
    );
    db.run(
      "DELETE FROM titles WHERE id NOT IN (SELECT title_id FROM watch_history WHERE title_id IS NOT NULL)",
    );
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
    db.run(
      "INSERT INTO _meta VALUES ('generated_at', ?), ('as_of', ?), ('source', ?)",
      [new Date().toISOString(), asOf, "https://rgo.pt/db"],
    );
    db.run("COMMIT");
    db.run("VACUUM");
    return db.export();
  } finally {
    db.close();
  }
}
