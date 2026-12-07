import type {
  CollectionConfig,
  CollectionSlug,
  Endpoint,
  Field,
  JsonObject,
  PayloadRequest,
} from "payload";

import { SYNCED_ACCESS } from "../access";

/**
 * The tables the sync jobs and the health webhook fill (src/lib/personal-data
 * in the site). Field names and ids are the ones they write, so rows read
 * back exactly as they were stored in Directus:
 *
 * - `id` is the row's own key (a hash, a date or the provider's id);
 * - `ts` is an ISO timestamp, stored and returned as `2026-01-31T09:00:00.000Z`;
 * - `day` is a calendar date kept as text, `2026-01-31`.
 */
type Kind = "text" | "long" | "int" | "float" | "bool" | "json" | "ts" | "day";

interface Column {
  kind: Kind;
  index?: boolean;
  default?: number | boolean | string;
}

type Columns = Record<string, Kind | Column>;

const indexed = (kind: Kind): Column => ({ kind, index: true });

const isColumn = (spec: Kind | Column): spec is Column =>
  typeof spec === "object";

function toField(name: string, spec: Kind | Column): Field {
  const {
    kind,
    index,
    default: defaultValue,
  }: Column = isColumn(spec) ? spec : { kind: spec };
  const base = { name, index, defaultValue };
  switch (kind) {
    case "text":
    case "day":
      return { ...base, type: "text" };
    case "long":
      return { ...base, type: "textarea" };
    case "int":
    case "float":
      return { ...base, type: "number" };
    case "bool":
      return { ...base, type: "checkbox" };
    case "json":
      return { ...base, type: "json" };
    case "ts":
      return {
        ...base,
        type: "date",
        admin: { date: { pickerAppearance: "dayAndTime" } },
      };
  }
}

/**
 * Many rows in one request: `create` adds rows,
 * `update` changes the fields each row names (by its id). The site's store
 * client (src/lib/personal-data/store.ts) batches writes through it.
 */
const bulkEndpoint = (name: string): Omit<Endpoint, "root"> => ({
  path: "/bulk",
  method: "post",
  handler: async (req: PayloadRequest) => {
    if (!req.user)
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json?.();
    const create: JsonObject[] = Array.isArray(body?.create) ? body.create : [];
    const update: JsonObject[] = Array.isArray(body?.update) ? body.update : [];
    // SAFETY: `name` is the slug of the collection this endpoint is on.
    const collection = name as CollectionSlug;
    // Payload's SQLite adapter runs without transactions: a failed row
    // stops the batch, and the caller's next run writes the rest again.
    try {
      for (const data of create) {
        // SAFETY: Payload validates the row against the collection's fields.
        await req.payload.create({
          collection,
          data: data as never,
          req,
          overrideAccess: false,
        });
      }
      for (const { id, ...data } of update) {
        await req.payload.update({
          collection,
          id: String(id),
          // SAFETY: as above, validated against the collection's fields.
          data: data as never,
          req,
          overrideAccess: false,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return Response.json({ error: message }, { status: 400 });
    }
    return Response.json({ created: create.length, updated: update.length });
  },
});

/** Names for the nav, in place of the table names. */
const LABELS = {
  data_sources: ["Sync source", "Sync sources"],
  sync_runs: ["Sync run", "Sync runs"],
  music_scrobbles: ["Scrobble", "Scrobbles"],
  music_recordings: ["Song", "Songs"],
  workouts: ["Workout", "Workouts"],
  routines: ["Routine", "Routines"],
  exercise_templates: ["Exercise", "Exercises"],
  health_days: ["Health day", "Health days"],
  sleep_sessions: ["Sleep session", "Sleep sessions"],
  contributions: ["Contribution day", "Contributions"],
  github_repos: ["GitHub repo", "GitHub repos"],
  github_commits: ["GitHub commit", "GitHub commits"],
  watch_history: ["Watch", "Watch history"],
  tmdb_titles: ["Title", "Titles (TMDB)"],
  weather_days: ["Weather day", "Weather"],
  heart_rate: ["Heart rate", "Heart rate"],
  thoughts: ["Thought", "Thoughts"],
} as const satisfies Record<string, readonly [string, string]>;

function synced(
  slug: keyof typeof LABELS,
  description: string,
  columns: Columns,
  title?: string,
): CollectionConfig {
  const names = Object.keys(columns);
  const [singular, plural] = LABELS[slug];
  return {
    slug,
    labels: { singular, plural },
    // Some tables have their own created_at/updated_at (Hevy, GitHub), which
    // Payload's timestamps would clash with.
    timestamps: false,
    access: SYNCED_ACCESS,
    admin: {
      group: "Synced data",
      description,
      useAsTitle: title,
      defaultColumns: ["id", ...names.slice(0, 5)],
      pagination: { defaultLimit: 50 },
    },
    endpoints: [bulkEndpoint(slug)],
    fields: [
      { name: "id", type: "text", required: true, admin: { readOnly: true } },
      ...names.map((name) => {
        const spec = columns[name];
        if (spec === undefined) throw new Error(`${slug}.${name}`);
        return toField(name, spec);
      }),
    ],
  };
}

export const SYNCED: CollectionConfig[] = [
  synced(
    "data_sources",
    "Import cursors and health of each sync.",
    {
      label: "text",
      cursor: "text",
      state: "json",
      status: { kind: "text", default: "pending" },
      last_synced_at: "ts",
      last_success_at: "ts",
      last_error: "long",
      records_synced: { kind: "int", default: 0 },
    },
    "label",
  ),
  synced("sync_runs", "One record for each import attempt.", {
    source: indexed("text"),
    mode: "text",
    status: indexed("text"),
    started_at: indexed("ts"),
    finished_at: "ts",
    records_seen: { kind: "int", default: 0 },
    records_written: { kind: "int", default: 0 },
    cursor_before: "text",
    cursor_after: "text",
    error: "long",
  }),
  synced(
    "music_scrobbles",
    "Every listen from ListenBrainz.",
    {
      source_id: indexed("text"),
      played_at: indexed("ts"),
      uts: indexed("int"),
      artist: "text",
      artist_mbid: "text",
      track: "text",
      track_mbid: "text",
      album: "text",
      album_mbid: "text",
      url: "long",
      image_url: "long",
      recording_mbid: indexed("text"),
    },
    "track",
  ),
  synced(
    "music_recordings",
    "MusicBrainz details of each song played.",
    {
      title: "text",
      artist: "text",
      length_seconds: "int",
      release_date: "text",
      genres: "json",
      genre: indexed("text"),
      genre_family: indexed("text"),
      artist_area: "text",
      artist_type: "text",
      global_listeners: "int",
      global_listens: "int",
      fetched_at: "ts",
    },
    "title",
  ),
  synced(
    "workouts",
    "Hevy workouts, with tombstones.",
    {
      title: "text",
      routine_id: indexed("text"),
      description: "long",
      start_time: indexed("ts"),
      end_time: "ts",
      created_at: "ts",
      updated_at: "ts",
      deleted_at: indexed("ts"),
      duration_minutes: "int",
      payload: "json",
    },
    "title",
  ),
  synced(
    "routines",
    "Hevy routines and their folders.",
    {
      title: "text",
      folder_id: indexed("int"),
      folder_title: indexed("text"),
      updated_at: "ts",
      payload: "json",
    },
    "title",
  ),
  synced(
    "exercise_templates",
    "Hevy exercises and their muscle groups.",
    {
      title: "text",
      primary_muscle_group: indexed("text"),
      secondary_muscle_groups: "json",
      is_custom: { kind: "bool", default: false },
    },
    "title",
  ),
  synced("health_days", "Daily phone health totals (Health Connect).", {
    date: indexed("day"),
    timezone: "text",
    observed_at: "ts",
    steps: "int",
    sleep_minutes: "int",
    active_minutes: "int",
    resting_hr: "int",
    avg_hr: "int",
    min_hr: "int",
    max_hr: "int",
    hrv_ms: "float",
    spo2_pct: "float",
    respiratory_rate: "float",
    distance_m: "int",
    active_calories: "int",
    total_calories: "int",
    weight_kg: "float",
    body_fat_pct: "float",
    vo2_max: "float",
    source: "text",
  }),
  synced("sleep_sessions", "Sleep sessions, by the day they ended.", {
    date: indexed("day"),
    session_start_time: "ts",
    session_end_time: indexed("ts"),
    duration_seconds: "int",
    deep_seconds: "int",
    rem_seconds: "int",
    light_seconds: "int",
    awake_seconds: "int",
    data_origin: "text",
    observed_at: "ts",
    source: "text",
  }),
  synced(
    "contributions",
    "Daily GitHub contributions and LeetCode submissions.",
    {
      source: indexed("text"),
      date: indexed("day"),
      count: "int",
    },
  ),
  synced(
    "github_repos",
    "Public GitHub repositories, with languages.",
    {
      name: indexed("text"),
      description: "long",
      primary_language: indexed("text"),
      languages: "json",
      stars: { kind: "int", default: 0 },
      forks: { kind: "int", default: 0 },
      is_fork: { kind: "bool", default: false },
      is_archived: { kind: "bool", default: false },
      created_at: "ts",
      pushed_at: indexed("ts"),
      url: "long",
    },
    "name",
  ),
  synced("github_commits", "Commits on public non-fork repositories.", {
    repo: indexed("text"),
    sha: "text",
    committed_at: indexed("ts"),
    message: "long",
    additions: { kind: "int", default: 0 },
    deletions: { kind: "int", default: 0 },
    changed_files: { kind: "int", default: 0 },
    language: "text",
  }),
  synced(
    "watch_history",
    "Every film and episode on the WeTrakr profile.",
    {
      kind: indexed("text"),
      title: "text",
      show_title: indexed("text"),
      season: "int",
      episode: "int",
      year: "int",
      watched_at: indexed("ts"),
      watched_at_unknown: { kind: "bool", default: false },
      is_backfill: { kind: "bool", default: false },
      plays: { kind: "int", default: 1 },
      tmdb_id: "int",
      title_id: indexed("text"),
      runtime_minutes: "int",
      poster_url: "long",
      rating: "int",
    },
    "title",
  ),
  synced(
    "tmdb_titles",
    "TMDB details of each film and show watched.",
    {
      kind: "text",
      title: "text",
      release_year: "int",
      genres: "json",
      genre: indexed("text"),
      countries: "json",
      language: "text",
      runtime_minutes: "int",
      fetched_at: "ts",
    },
    "title",
  ),
  synced("weather_days", "Daily weather in Porto (Open-Meteo).", {
    date: indexed("day"),
    temp_max_c: "float",
    temp_min_c: "float",
    temp_mean_c: "float",
    rain_mm: "float",
    rain_hours: "float",
    sunshine_hours: "float",
    daylight_hours: "float",
    wind_max_kmh: "float",
    weather_code: "int",
    sunrise: "text",
    sunset: "text",
  }),
  synced("heart_rate", "Heart rate in 15-minute buckets.", {
    time: indexed("ts"),
    bpm: "float",
    min_bpm: "int",
    max_bpm: "int",
    samples: "int",
  }),
  synced("thoughts", "Short posts, read from Bluesky.", {
    platform: indexed("text"),
    text: "long",
    published_at: indexed("ts"),
    url: "long",
    reply_to: "long",
    images: "json",
    likes: "int",
    reposts: "int",
    replies: "int",
  }),
];

/** The synced slugs, for the importer and the dashboard. */
export const SYNCED_SLUGS = SYNCED.map((collection) => collection.slug);
