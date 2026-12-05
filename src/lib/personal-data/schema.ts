import type { JsonValue } from "../json";
import { getPersonalDataDirectus } from "./directus";
import { SOURCE_LABELS, SYNC_SOURCES } from "./model";

// Directus field metadata is written back with a known shape; the read-side
// response keeps free-form JSON under `meta`/`schema`.
type DirectusFieldOptions = {
  interface?: string;
  /** How lists and tables show the value, e.g. "image". */
  display?: string;
  required?: boolean;
  hidden?: boolean;
  readonly?: boolean;
  special?: string[];
  options?: { [key: string]: JsonValue };
  /** "half" puts two fields side by side in the edit form. */
  width?: "half" | "full";
  /** Help shown under the field. */
  note?: string;
  /** Rules on the item's other values, e.g. hide a field for some kinds. */
  conditions?: JsonValue[];
};

type DirectusFieldSchema = {
  is_primary_key?: boolean;
  has_auto_increment?: boolean;
  is_nullable?: boolean;
  is_indexed?: boolean;
  default_value?: JsonValue | null;
  max_length?: number | null;
};

interface FieldDefinition {
  field: string;
  type: string;
  meta?: DirectusFieldOptions;
  schema?: DirectusFieldSchema;
}

interface CollectionDefinition {
  collection: string;
  icon: string;
  note: string;
  fields: FieldDefinition[];
  /** One record, edited as a form (the homepage). */
  singleton?: boolean;
  /** How a row reads in Directus lists and relations. */
  displayTemplate?: string;
  /** Field Directus uses for drag-and-drop ordering. */
  sortField?: string;
  /** The page on rgo.pt it shows on: Directus' live preview beside the
   * form, with {{field}} placeholders. */
  previewUrl?: string;
}

/**
 * Sidebar folders: what Rodrigo edits, in this order, open; everything the
 * sync jobs fill goes in a folded "synced" folder.
 */
const CONTENT = [
  "posts",
  "cv_entries",
  "cv_skills",
  "uses",
  "faves",
  "homepage",
  "pages",
  "socials",
];
const FOLDERS = [
  {
    collection: "content",
    icon: "edit_note",
    note: "What the site shows. Edit and add here.",
    collapse: "open",
  },
  {
    collection: "synced",
    icon: "sync",
    note: "Filled by the sync jobs and webhooks. No need to edit.",
    collapse: "closed",
  },
];

function primaryString(field = "id", maxLength = 128): FieldDefinition {
  return {
    field,
    type: "string",
    meta: { interface: "input", hidden: true, readonly: true },
    schema: {
      is_primary_key: true,
      is_nullable: false,
      max_length: maxLength,
    },
  };
}

function field(
  name: string,
  type: string,
  options: {
    required?: boolean;
    indexed?: boolean;
    hidden?: boolean;
    readonly?: boolean;
    interface?: string;
    defaultValue?: JsonValue;
    maxLength?: number;
    special?: string[];
    choices?: string[];
  } = {},
): FieldDefinition {
  return {
    field: name,
    type,
    meta: {
      interface:
        options.interface ??
        (type === "json"
          ? "input-code"
          : type === "boolean"
            ? "boolean"
            : type === "text"
              ? "input-multiline"
              : type === "date" || type === "timestamp"
                ? "datetime"
                : "input"),
      required: options.required ?? false,
      hidden: options.hidden ?? false,
      readonly: options.readonly ?? false,
      special: options.special ?? (type === "json" ? ["cast-json"] : []),
      ...(options.choices && {
        options: {
          choices: options.choices.map((value) => ({ text: value, value })),
        },
      }),
    },
    schema: {
      is_nullable: !(options.required ?? false),
      is_indexed: options.indexed ?? false,
      default_value:
        options.defaultValue === undefined ? null : options.defaultValue,
      max_length: options.maxLength ?? null,
    },
  };
}

/** A primary key the editor types: the slug in the page's URL. */
function primarySlug(field = "id", maxLength = 128): FieldDefinition {
  return {
    field,
    type: "string",
    meta: {
      interface: "input",
      required: true,
      options: { slug: true },
      note: "Lowercase words joined by dashes. It is the page's address.",
    },
    schema: {
      is_primary_key: true,
      is_nullable: false,
      max_length: maxLength,
    },
  };
}

/** An image or file uploaded to Directus, served through /media/<id>. */
function file(name: string): FieldDefinition {
  return {
    field: name,
    type: "uuid",
    meta: { interface: "file-image", display: "image", special: ["file"] },
    schema: { is_nullable: true },
  };
}

/** Markdown, written in a plain sans font and previewed in the site's serif
 * (Directus' custom CSS, set in its settings, makes the box bigger). */
const markdown = (name: string, required = false): FieldDefinition =>
  form(field(name, "text", { interface: "input-rich-text-md", required }), {
    options: { editorFont: "sans-serif", previewFont: "serif" },
  });

/** Off the site and out of the public database while on. */
const hidden = (): FieldDefinition =>
  half(
    field("hidden", "boolean", { required: true, defaultValue: false }),
    "Off the site for now; turn off to bring it back.",
  );

/** Field note for Markdown bodies: the gallery syntax (AGENTS.md). */
const PICTURES_NOTE =
  'Pictures: a paragraph of only images (one per line) is a row of thumbnails; a plain first line above them is its label. A title sets the size, "large" or "full", or else is the caption: ![Map](/media/<id> "large: the offline map"). A YouTube link on its own line in the row is a video thumbnail.';

const tags = (name: string): FieldDefinition =>
  field(name, "json", { interface: "tags" });

/** A JSON array of strings or objects, edited as code. */
const list = (name: string): FieldDefinition => field(name, "json");

/**
 * A JSON array of strings, one editable row each: drag to reorder, Enter
 * adds a row, Backspace on an empty row removes it. The interface is the
 * @directus-labs/simple-list-interface extension (AGENTS.md).
 */
const lines = (name: string, addLabel: string): FieldDefinition =>
  form(field(name, "json"), {
    interface: "simple-list",
    options: { addLabel, size: "small" },
  });

/** The same field with extra form settings (width, note, conditions). */
function form(
  definition: FieldDefinition,
  meta: DirectusFieldOptions,
): FieldDefinition {
  return { ...definition, meta: { ...definition.meta, ...meta } };
}

const half = (definition: FieldDefinition, note?: string): FieldDefinition =>
  form(definition, { width: "half", ...(note && { note }) });

/** Shown only when `kind` is one of these (CV entries, faves). */
const onlyFor = (...kinds: string[]): DirectusFieldOptions => ({
  conditions: [
    {
      name: `Only for ${kinds.join(", ")}`,
      rule: { kind: { _nin: kinds } },
      hidden: true,
      options: {},
    },
  ],
});

const dateCreated = field("date_created", "timestamp", {
  hidden: true,
  readonly: true,
  special: ["date-created", "cast-timestamp"],
});
const dateUpdated = field("date_updated", "timestamp", {
  hidden: true,
  readonly: true,
  special: ["date-updated", "cast-timestamp"],
});

export const PERSONAL_DATA_SCHEMA: CollectionDefinition[] = [
  {
    collection: "data_sources",
    icon: "sync",
    note: "Import cursors and health. Credentials stay in the service environment.",
    fields: [
      primaryString("id", 32),
      field("label", "string", { required: true, maxLength: 64 }),
      field("cursor", "string", { maxLength: 255 }),
      field("state", "json"),
      field("status", "string", {
        required: true,
        defaultValue: "pending",
        maxLength: 24,
      }),
      field("last_synced_at", "timestamp"),
      field("last_success_at", "timestamp"),
      field("last_error", "text"),
      field("records_synced", "integer", {
        required: true,
        defaultValue: 0,
      }),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "sync_runs",
    icon: "history",
    note: "One audit record for each provider import attempt.",
    fields: [
      primaryString("id", 64),
      field("source", "string", { required: true, indexed: true }),
      field("mode", "string", { required: true }),
      field("status", "string", { required: true, indexed: true }),
      field("started_at", "timestamp", { required: true, indexed: true }),
      field("finished_at", "timestamp"),
      field("records_seen", "integer", { defaultValue: 0 }),
      field("records_written", "integer", { defaultValue: 0 }),
      field("cursor_before", "string", { maxLength: 255 }),
      field("cursor_after", "string", { maxLength: 255 }),
      field("error", "text"),
    ],
  },
  {
    collection: "music_scrobbles",
    icon: "music_note",
    note: "Every listen from ListenBrainz (the Last.fm years were imported there), with deterministic duplicate protection.",
    fields: [
      primaryString("id", 64),
      field("source_id", "string", { indexed: true, maxLength: 128 }),
      field("played_at", "timestamp", { required: true, indexed: true }),
      field("uts", "integer", { required: true, indexed: true }),
      field("artist", "string", { required: true }),
      field("artist_mbid", "string", { maxLength: 64 }),
      field("track", "string", { required: true }),
      field("track_mbid", "string", { maxLength: 64 }),
      field("album", "string"),
      field("album_mbid", "string", { maxLength: 64 }),
      field("url", "text"),
      field("image_url", "text"),
      field("recording_mbid", "string", { indexed: true, maxLength: 64 }),
      dateCreated,
    ],
  },
  {
    collection: "music_recordings",
    icon: "album",
    note: "MusicBrainz details of each song played: genres, length, release year, artist, and how many ListenBrainz users play it.",
    displayTemplate: "{{title}}",
    fields: [
      primaryString("id", 64),
      field("title", "string"),
      field("artist", "string"),
      field("length_seconds", "integer"),
      field("release_date", "string", { maxLength: 16 }),
      field("genres", "json"),
      field("genre", "string", { indexed: true, maxLength: 64 }),
      field("genre_family", "string", { indexed: true, maxLength: 32 }),
      field("artist_area", "string", { maxLength: 128 }),
      field("artist_type", "string", { maxLength: 32 }),
      field("global_listeners", "integer"),
      field("global_listens", "integer"),
      field("fetched_at", "timestamp"),
    ],
  },
  {
    collection: "workouts",
    icon: "fitness_center",
    note: "Hevy workouts, including the original exercise payload and tombstones.",
    fields: [
      primaryString("id", 64),
      field("title", "string"),
      field("routine_id", "string", { indexed: true, maxLength: 64 }),
      field("description", "text"),
      field("start_time", "timestamp", { indexed: true }),
      field("end_time", "timestamp"),
      field("created_at", "timestamp"),
      field("updated_at", "timestamp"),
      field("deleted_at", "timestamp", { indexed: true }),
      field("duration_minutes", "integer"),
      field("payload", "json"),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "routines",
    icon: "format_list_bulleted",
    note: "Hevy routines and their folder membership.",
    fields: [
      primaryString("id", 64),
      field("title", "string", { required: true }),
      field("folder_id", "integer", { indexed: true }),
      field("folder_title", "string", { indexed: true }),
      field("updated_at", "timestamp"),
      field("payload", "json", { required: true }),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "exercise_templates",
    icon: "exercise",
    note: "Hevy exercise metadata used to map workout exercises to muscle groups.",
    fields: [
      primaryString("id", 64),
      field("title", "string", { required: true }),
      field("primary_muscle_group", "string", {
        required: true,
        indexed: true,
        maxLength: 32,
      }),
      field("secondary_muscle_groups", "json", { required: true }),
      field("is_custom", "boolean", {
        required: true,
        defaultValue: false,
      }),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "health_days",
    icon: "directions_walk",
    note: "Daily phone health aggregates received from the private ingestion API.",
    fields: [
      primaryString("id", 64),
      field("date", "date", { required: true, indexed: true }),
      field("timezone", "string", { required: true, maxLength: 64 }),
      field("observed_at", "timestamp", { required: true }),
      field("steps", "integer"),
      field("sleep_minutes", "integer"),
      field("active_minutes", "integer"),
      field("resting_hr", "integer"),
      field("avg_hr", "integer"),
      field("min_hr", "integer"),
      field("max_hr", "integer"),
      field("hrv_ms", "float"),
      field("spo2_pct", "float"),
      field("respiratory_rate", "float"),
      field("distance_m", "integer"),
      field("active_calories", "integer"),
      field("total_calories", "integer"),
      field("weight_kg", "float"),
      field("body_fat_pct", "float"),
      field("vo2_max", "float"),
      field("source", "string", { required: true }),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "sleep_sessions",
    icon: "bedtime",
    note: "Health Connect sleep sessions, attributed to the day they ended.",
    fields: [
      primaryString("id", 96),
      field("date", "date", { required: true, indexed: true }),
      field("session_start_time", "timestamp"),
      field("session_end_time", "timestamp", {
        required: true,
        indexed: true,
      }),
      field("duration_seconds", "integer", { required: true }),
      field("deep_seconds", "integer"),
      field("rem_seconds", "integer"),
      field("light_seconds", "integer"),
      field("awake_seconds", "integer"),
      field("data_origin", "string", { maxLength: 128 }),
      field("observed_at", "timestamp", { required: true }),
      field("source", "string", { required: true }),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "contributions",
    icon: "commit",
    note: "Daily GitHub contributions and LeetCode submissions.",
    fields: [
      primaryString("id", 64),
      field("source", "string", { required: true, indexed: true }),
      field("date", "date", { required: true, indexed: true }),
      field("count", "integer", { required: true }),
      dateUpdated,
    ],
  },
  {
    collection: "github_repos",
    icon: "folder_code",
    note: "Public GitHub repositories of rodrgds and the organisations rodrgds owns, with language byte counts.",
    fields: [
      primaryString("id", 128),
      field("name", "string", { required: true, indexed: true }),
      field("description", "text"),
      field("primary_language", "string", { maxLength: 64, indexed: true }),
      field("languages", "json"),
      field("stars", "integer", { defaultValue: 0 }),
      field("forks", "integer", { defaultValue: 0 }),
      field("is_fork", "boolean", { required: true, defaultValue: false }),
      field("is_archived", "boolean", { required: true, defaultValue: false }),
      field("created_at", "timestamp"),
      field("pushed_at", "timestamp", { indexed: true }),
      field("url", "text"),
      dateUpdated,
    ],
  },
  {
    collection: "github_commits",
    icon: "history",
    note: "Commits authored by rodrgds on public non-fork GitHub repositories.",
    fields: [
      primaryString("id", 64),
      field("repo", "string", {
        required: true,
        indexed: true,
        maxLength: 128,
      }),
      field("sha", "string", { required: true, maxLength: 64 }),
      field("committed_at", "timestamp", { required: true, indexed: true }),
      field("message", "text"),
      field("additions", "integer", { defaultValue: 0 }),
      field("deletions", "integer", { defaultValue: 0 }),
      field("changed_files", "integer", { defaultValue: 0 }),
      field("language", "string", { maxLength: 64 }),
      dateUpdated,
    ],
  },
  {
    collection: "watch_history",
    icon: "movie",
    note: "Every film and episode on the WeTrakr profile, backfills included.",
    displayTemplate: "{{title}}",
    fields: [
      primaryString("id", 64),
      field("kind", "string", { required: true, indexed: true }),
      field("title", "string", { required: true }),
      field("show_title", "string", { indexed: true }),
      field("season", "integer"),
      field("episode", "integer"),
      field("year", "integer"),
      field("watched_at", "timestamp", { indexed: true }),
      field("watched_at_unknown", "boolean", {
        required: true,
        defaultValue: false,
      }),
      field("is_backfill", "boolean", { required: true, defaultValue: false }),
      field("plays", "integer", { required: true, defaultValue: 1 }),
      field("tmdb_id", "integer"),
      field("title_id", "string", { indexed: true, maxLength: 32 }),
      field("runtime_minutes", "integer"),
      field("poster_url", "text"),
      field("rating", "integer"),
      dateUpdated,
    ],
  },
  {
    collection: "tmdb_titles",
    icon: "theaters",
    note: "TMDB details of each film and show watched: genres, countries, language and runtime.",
    displayTemplate: "{{title}}",
    fields: [
      primaryString("id", 32),
      field("kind", "string", { required: true, maxLength: 16 }),
      field("title", "string"),
      field("release_year", "integer"),
      field("genres", "json"),
      field("genre", "string", { indexed: true, maxLength: 64 }),
      field("countries", "json"),
      field("language", "string", { maxLength: 16 }),
      field("runtime_minutes", "integer"),
      field("fetched_at", "timestamp"),
    ],
  },
  {
    collection: "weather_days",
    icon: "partly_cloudy_day",
    note: "Daily weather in Porto from Open-Meteo.",
    fields: [
      primaryString("id", 16),
      field("date", "date", { required: true, indexed: true }),
      field("temp_max_c", "float"),
      field("temp_min_c", "float"),
      field("temp_mean_c", "float"),
      field("rain_mm", "float"),
      field("rain_hours", "float"),
      field("sunshine_hours", "float"),
      field("daylight_hours", "float"),
      field("wind_max_kmh", "float"),
      field("weather_code", "integer"),
      field("sunrise", "string", { maxLength: 32 }),
      field("sunset", "string", { maxLength: 32 }),
    ],
  },
  {
    collection: "heart_rate",
    icon: "monitor_heart",
    note: "Heart rate in 15-minute buckets from the phone (Health Connect).",
    fields: [
      primaryString("id", 32),
      field("time", "timestamp", { required: true, indexed: true }),
      field("bpm", "float", { required: true }),
      field("min_bpm", "integer"),
      field("max_bpm", "integer"),
      field("samples", "integer"),
    ],
  },
  {
    collection: "thoughts",
    icon: "forum",
    note: "Short posts, read from Bluesky (OpenPost crossposts them everywhere).",
    displayTemplate: "{{text}}",
    fields: [
      primaryString("id", 160),
      field("platform", "string", { required: true, indexed: true }),
      field("text", "text", { required: true }),
      field("published_at", "timestamp", { required: true, indexed: true }),
      field("url", "text"),
      field("reply_to", "text"),
      field("images", "json"),
      field("likes", "integer"),
      field("reposts", "integer"),
      field("replies", "integer"),
      dateUpdated,
    ],
  },
  {
    collection: "homepage",
    previewUrl: "https://rgo.pt/",
    icon: "home",
    note: "The home page: name, photo and the short list under it.",
    singleton: true,
    fields: [
      {
        field: "id",
        type: "integer",
        meta: { interface: "input", hidden: true, readonly: true },
        schema: { is_primary_key: true, has_auto_increment: true },
      },
      field("title", "string", { required: true }),
      file("image"),
      field("image_alt", "string"),
      markdown("bio_markdown", true),
      field("writings_heading", "string", { defaultValue: "Writings" }),
      dateUpdated,
    ],
  },
  {
    collection: "posts",
    previewUrl: "https://rgo.pt/posts/{{id}}",
    icon: "article",
    note: "Writings at /posts/<id>. Only published posts show.",
    displayTemplate: "{{title}}",
    fields: [
      form(field("title", "string", { required: true }), { width: "full" }),
      half(primarySlug("id"), "The address: /posts/<id>."),
      half(
        field("status", "string", {
          required: true,
          indexed: true,
          interface: "select-dropdown",
          choices: ["draft", "published", "unlisted"],
          defaultValue: "draft",
          maxLength: 16,
        }),
        "Only published posts are listed; unlisted ones open by link.",
      ),
      form(field("description", "text", { required: true }), {
        note: "One or two sentences for the list, RSS and link previews.",
      }),
      half(
        field("published_at", "date", { required: true, indexed: true }),
        "The page shows the day of the last save too, when it is later.",
      ),
      half(tags("tags")),
      half(file("cover_image")),
      form(markdown("body", true), { note: PICTURES_NOTE }),
      half(
        field("katex", "boolean", { required: true, defaultValue: false }),
        "Turn on for $math$ in the body.",
      ),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "pages",
    previewUrl: "https://rgo.pt/",
    icon: "description",
    note: "Prose pages such as /about.",
    displayTemplate: "{{title}}",
    fields: [
      half(primarySlug("id", 64)),
      half(field("title", "string", { required: true })),
      field("description", "text"),
      form(markdown("body", true), { note: PICTURES_NOTE }),
      half(file("image"), "Optional picture above the text."),
      half(field("image_alt", "string")),
      field("image_caption", "string"),
      dateUpdated,
    ],
  },
  {
    collection: "cv_entries",
    previewUrl: "https://rgo.pt/cv/{{id}}",
    icon: "work_history",
    note: "Every CV entry. /cv, /cv/<id> and the PDF read from here.",
    displayTemplate: "{{logo.$thumbnail}} {{name}} ({{kind}})",
    fields: [
      half(
        field("kind", "string", {
          required: true,
          indexed: true,
          interface: "select-dropdown",
          choices: [
            "experience",
            "project",
            "education",
            "certification",
            "honor",
          ],
          maxLength: 16,
        }),
        "Pick this first: the form shows the fields that kind uses.",
      ),
      half(primarySlug("id"), "The address: /cv/<id>."),
      half(
        field("name", "string", { required: true }),
        "Company, project, school, certificate or award.",
      ),
      half(field("short", "string"), "A shorter name for crowded rows."),
      form(field("tagline", "string"), {
        note: "One line on what it is.",
        ...onlyFor("project"),
      }),
      form(field("blurb", "string"), {
        note: "A few words for the /cv list, like 'Open-source social media scheduler'.",
        ...onlyFor("project"),
      }),
      form(field("role", "string"), {
        width: "half",
        note: "Job title, degree, or your role on the project.",
        ...onlyFor("experience", "project", "education"),
      }),
      form(field("area", "string"), {
        width: "half",
        note: "Field of study.",
        ...onlyFor("education"),
      }),
      form(field("org", "string"), {
        width: "half",
        note: "Who issued it.",
        ...onlyFor("certification", "honor"),
      }),
      form(field("org_short", "string"), {
        width: "half",
        note: "Short company or issuer name.",
        ...onlyFor("experience", "certification", "honor"),
      }),
      form(
        field("employment_type", "string", {
          maxLength: 24,
          interface: "select-dropdown",
          choices: [
            "full-time",
            "part-time",
            "internship",
            "freelance",
            "contract",
            "volunteer",
          ],
        }),
        { width: "half", ...onlyFor("experience") },
      ),
      form(
        field("category", "string", {
          maxLength: 24,
          interface: "select-dropdown",
          choices: ["personal", "university"],
        }),
        { width: "half", ...onlyFor("project") },
      ),
      form(
        field("status", "string", {
          maxLength: 16,
          interface: "select-dropdown",
          choices: ["active", "wip", "paused", "archived"],
        }),
        {
          width: "half",
          note: 'Paused projects stay on the CV but leave "now".',
          ...onlyFor("project"),
        },
      ),
      form(field("location", "string"), {
        width: "half",
        ...onlyFor("experience", "education"),
      }),
      half(
        field("start_date", "string", { required: true, maxLength: 10 }),
        "YYYY-MM. The date itself for certificates and awards.",
      ),
      form(field("end_date", "string", { maxLength: 10 }), {
        width: "half",
        note: "YYYY-MM. Empty while it is still going.",
        conditions: [
          {
            name: "Awards have one date",
            rule: { kind: { _eq: "honor" } },
            hidden: true,
            options: {},
          },
        ],
      }),
      form(field("grade", "string"), {
        width: "half",
        ...onlyFor("education"),
      }),
      form(field("grade_note", "string"), {
        width: "half",
        ...onlyFor("education"),
      }),
      form(field("association", "string"), {
        width: "half",
        note: "The school or team it was with.",
        ...onlyFor("honor"),
      }),
      half(
        field("url", "text", { interface: "input" }),
        "Site, credential or news link.",
      ),
      form(field("repo", "string"), {
        width: "half",
        note: "Only for public repositories.",
        ...onlyFor("project"),
      }),
      form(field("demo_video", "text", { interface: "input" }), {
        width: "half",
        ...onlyFor("project"),
      }),
      half(file("logo"), "From the Logos folder."),
      form(field("logo_size", "float"), {
        width: "half",
        ...onlyFor("project"),
      }),
      half(file("image")),
      form(file("cover"), {
        width: "half",
        note: "The peek picture. Defaults to the body's first image.",
        ...onlyFor("project"),
      }),
      half(
        field("featured", "boolean", { required: true, defaultValue: false }),
        'A main one: /cv shows these first; the rest wait behind "show all".',
      ),
      half(
        field("hidden", "boolean", { required: true, defaultValue: false }),
        "Left off the site and the public database for now.",
      ),
      half(tags("tags")),
      form(lines("bullets", "Add a bullet"), {
        note: "One line each, for the PDF and the list. Drag to reorder.",
      }),
      form(lines("activities", "Add an activity"), {
        ...onlyFor("education"),
      }),
      form(lines("related", "Add an entry id"), {
        note: "Ids of other CV entries to link.",
      }),
      form(markdown("body"), { note: PICTURES_NOTE }),
      dateUpdated,
    ],
  },
  {
    collection: "cv_skills",
    previewUrl: "https://rgo.pt/cv.pdf",
    icon: "psychology",
    note: "The Skills lines at the end of the CV PDF, in this order.",
    displayTemplate: "{{label}}",
    sortField: "sort",
    fields: [
      half(primarySlug("id", 64), "Lowercase words joined by dashes."),
      half(field("label", "string", { required: true }), "e.g. Languages."),
      form(lines("items", "Add a skill"), {
        note: "In the order they read. Drag to reorder.",
      }),
      field("sort", "integer", { hidden: true }),
      dateUpdated,
    ],
  },
  {
    collection: "faves",
    previewUrl: "https://rgo.pt/faves",
    icon: "favorite",
    note: "Favourite films, shows, podcasts, books, blogs, articles, videos.",
    displayTemplate: "{{image.$thumbnail}} {{title}}",
    sortField: "sort",
    fields: [
      half(
        field("kind", "string", {
          required: true,
          indexed: true,
          interface: "select-dropdown",
          choices: [
            "movies",
            "shows",
            "podcasts",
            "books",
            "blogs",
            "articles",
            "videos",
            "cool",
          ],
          maxLength: 16,
        }),
      ),
      half(primarySlug("id")),
      half(field("title", "string", { required: true })),
      half(field("creator", "string"), "Director, author or channel."),
      half(field("year", "string", { maxLength: 16 })),
      form(
        field("rating", "integer", {
          required: true,
          defaultValue: 5,
          interface: "slider",
        }),
        {
          width: "half",
          options: {
            minValue: 1,
            maxValue: 5,
            stepInterval: 1,
            alwaysShowValue: true,
          },
        },
      ),
      hidden(),
      half(field("url", "text", { interface: "input" })),
      half(file("image"), "Poster or cover. Upload it; no outside links."),
      half(
        field("icon", "string", { maxLength: 16 }),
        "An emoji when there is no picture.",
      ),
      form(field("tmdb_id", "integer"), {
        width: "half",
        ...onlyFor("movies", "shows"),
      }),
      field("comment", "text"),
      half(tags("categories")),
      form(list("favorite_episodes"), {
        interface: "list",
        options: {
          addLabel: "Add an episode",
          template: "{{number}} {{title}}",
          fields: [
            {
              field: "number",
              name: "Number",
              type: "string",
              meta: { interface: "input", width: "half" },
            },
            {
              field: "title",
              name: "Title",
              type: "string",
              meta: { interface: "input", width: "half" },
            },
          ],
        },
        ...onlyFor("podcasts", "shows"),
      }),
      form(field("image_url", "text", { interface: "input" }), {
        width: "half",
        hidden: true,
        note: "Old outside link; image replaces it.",
      }),
      field("sort", "integer", { hidden: true }),
      dateUpdated,
    ],
  },
  {
    collection: "uses",
    previewUrl: "https://rgo.pt/uses",
    icon: "construction",
    note: "The /uses tree. parent nests a row under another.",
    displayTemplate: "{{logo.$thumbnail}} {{name}}",
    sortField: "sort",
    fields: [
      half(field("name", "string", { required: true })),
      half(primarySlug("id")),
      half(
        field("parent", "string", {
          indexed: true,
          interface: "select-dropdown-m2o",
          special: ["m2o"],
        }),
        "The item this sits under. Empty for a top-level item.",
      ),
      half(file("logo"), "From the Logos folder."),
      form(field("section", "string", { indexed: true }), {
        width: "half",
        note: "Top-level items only, e.g. Apps/Programs.",
        conditions: [
          {
            name: "Children take their parent's section",
            rule: { parent: { _nnull: true } },
            hidden: true,
            options: {},
          },
        ],
      }),
      form(field("subsection", "string"), {
        width: "half",
        conditions: [
          {
            name: "Children take their parent's subsection",
            rule: { parent: { _nnull: true } },
            hidden: true,
            options: {},
          },
        ],
      }),
      half(field("url", "text", { interface: "input" })),
      half(field("description", "string")),
      half(
        field("referral", "boolean", { required: true, defaultValue: false }),
      ),
      hidden(),
      {
        field: "children",
        type: "alias",
        meta: {
          interface: "list-o2m-tree-view",
          special: ["o2m"],
          options: { displayTemplate: "{{name}}" },
          note: "Drag to reorder or nest. Changes save with this item.",
        },
      },
      field("sort", "integer", { hidden: true }),
      dateUpdated,
    ],
  },
  {
    collection: "socials",
    previewUrl: "https://rgo.pt/",
    icon: "share",
    note: "Accounts. Primary ones show on the home page.",
    displayTemplate: "{{logo.$thumbnail}} {{label}}",
    sortField: "sort",
    fields: [
      half(field("label", "string", { required: true })),
      half(primarySlug("id", 32)),
      half(field("handle", "string", { required: true })),
      half(field("url", "text", { required: true, interface: "input" })),
      half(file("logo")),
      half(
        field("primary", "boolean", { required: true, defaultValue: false }),
        'Shown in the footer; the rest go under "more".',
      ),
      field("sort", "integer", { hidden: true }),
    ],
  },
];

interface CollectionMetadata {
  collection: string;
}

interface FieldMetadata {
  collection: string;
  field: string;
  type: string;
  meta?: { special?: string[] | null };
}

interface RelationMetadata {
  collection: string;
  field: string;
}

/** File fields need a relation to directus_files to open the image picker. */
async function linkFileFields(definition: CollectionDefinition): Promise<void> {
  const fileFields = definition.fields.filter((entry) =>
    entry.meta?.special?.includes("file"),
  );
  if (fileFields.length === 0) return;
  const directus = getPersonalDataDirectus();
  const relations = await directus.request<RelationMetadata[]>(
    `/relations/${definition.collection}`,
  );
  const linked = new Set(relations.map((relation) => relation.field));
  for (const fileField of fileFields) {
    if (linked.has(fileField.field)) continue;
    await directus.request("/relations", {
      method: "POST",
      body: JSON.stringify({
        collection: definition.collection,
        field: fileField.field,
        related_collection: "directus_files",
        schema: { on_delete: "SET NULL" },
      }),
    });
  }
}

/** uses.parent picks another uses row; `children` edits them as a tree. */
async function linkUsesTree(): Promise<void> {
  const directus = getPersonalDataDirectus();
  const relations =
    await directus.request<RelationMetadata[]>("/relations/uses");
  if (relations.some((relation) => relation.field === "parent")) return;
  await directus.request("/relations", {
    method: "POST",
    body: JSON.stringify({
      collection: "uses",
      field: "parent",
      related_collection: "uses",
      meta: { one_field: "children", sort_field: "sort" },
      // Metadata only: no foreign key, the export checks the tree.
      schema: null,
    }),
  });
}

/**
 * Folders, order and form layout. Content collections get their field
 * settings rewritten from this file, so the edit forms follow it.
 */
async function applyLayout(): Promise<void> {
  const directus = getPersonalDataDirectus();
  const collections =
    await directus.request<CollectionMetadata[]>("/collections");
  const existing = new Set(collections.map((entry) => entry.collection));
  for (const [index, folder] of FOLDERS.entries()) {
    const meta = {
      icon: folder.icon,
      note: folder.note,
      collapse: folder.collapse,
      sort: index + 1,
    };
    await (existing.has(folder.collection)
      ? directus.request(`/collections/${folder.collection}`, {
          method: "PATCH",
          body: JSON.stringify({ meta }),
        })
      : directus.request("/collections", {
          method: "POST",
          body: JSON.stringify({
            collection: folder.collection,
            meta,
            schema: null,
          }),
        }));
  }
  const synced = PERSONAL_DATA_SCHEMA.filter(
    (definition) => !CONTENT.includes(definition.collection),
  );
  for (const definition of PERSONAL_DATA_SCHEMA) {
    const content = CONTENT.indexOf(definition.collection);
    await directus.request(`/collections/${definition.collection}`, {
      method: "PATCH",
      body: JSON.stringify({
        meta: {
          icon: definition.icon,
          note: definition.note,
          display_template: definition.displayTemplate ?? null,
          sort_field: definition.sortField ?? null,
          preview_url: definition.previewUrl ?? null,
          group: content >= 0 ? "content" : "synced",
          sort: content >= 0 ? content + 1 : synced.indexOf(definition) + 1,
        },
      }),
    });
    if (content < 0) continue;
    for (const [index, entry] of definition.fields.entries()) {
      await directus.request(
        `/fields/${definition.collection}/${entry.field}`,
        {
          method: "PATCH",
          body: JSON.stringify({ meta: { ...entry.meta, sort: index + 1 } }),
        },
      );
    }
  }
}

export async function applyPersonalDataSchema(): Promise<void> {
  const directus = getPersonalDataDirectus();
  const collections =
    await directus.request<CollectionMetadata[]>("/collections");
  const existingCollections = new Set(
    collections.map((entry) => entry.collection),
  );

  for (const definition of PERSONAL_DATA_SCHEMA) {
    if (!existingCollections.has(definition.collection)) {
      // The key goes first; forms order the rest by their place in the list.
      const primaryKey = definition.fields.find(
        (entry) => entry.schema?.is_primary_key,
      );
      const remainingFields = definition.fields.filter(
        (entry) => entry !== primaryKey,
      );
      await directus.request("/collections", {
        method: "POST",
        body: JSON.stringify({
          collection: definition.collection,
          meta: {
            accountability: "none",
            icon: definition.icon,
            note: definition.note,
            singleton: definition.singleton ?? false,
            display_template: definition.displayTemplate ?? null,
            sort_field: definition.sortField ?? null,
            preview_url: definition.previewUrl ?? null,
          },
          schema: {},
          fields: primaryKey
            ? [primaryKey, ...remainingFields]
            : remainingFields,
        }),
      });
      existingCollections.add(definition.collection);
      await linkFileFields(definition);
      continue;
    }

    const existingFields = await directus.request<FieldMetadata[]>(
      `/fields/${definition.collection}`,
    );
    const names = new Set(existingFields.map((entry) => entry.field));
    for (const missingField of definition.fields.filter(
      (entry) => !names.has(entry.field),
    )) {
      await directus.request(`/fields/${definition.collection}`, {
        method: "POST",
        body: JSON.stringify(missingField),
      });
    }

    for (const jsonField of definition.fields.filter(
      (entry) => entry.type === "json",
    )) {
      const current = existingFields.find(
        (entry) => entry.field === jsonField.field,
      );
      if (!current?.meta?.special?.includes("cast-json")) {
        await directus.request(
          `/fields/${definition.collection}/${jsonField.field}`,
          {
            method: "PATCH",
            body: JSON.stringify({ meta: { special: ["cast-json"] } }),
          },
        );
      }
    }
  }

  for (const definition of PERSONAL_DATA_SCHEMA) {
    await linkFileFields(definition);
  }
  await linkUsesTree();
  await applyLayout();

  await directus.upsertMany(
    "data_sources",
    SYNC_SOURCES.map((source) => ({
      id: source,
      label: SOURCE_LABELS[source],
      cursor: null,
      state: null,
      status: "pending",
      last_synced_at: null,
      last_success_at: null,
      last_error: null,
      records_synced: 0,
    })),
    true,
  );
}
