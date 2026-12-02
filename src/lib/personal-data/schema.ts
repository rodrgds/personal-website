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
  options?: { choices: { text: string; value: string }[] };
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
}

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
    meta: { interface: "input", required: true },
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

const markdown = (name: string, required = false): FieldDefinition =>
  field(name, "text", { interface: "input-rich-text-md", required });

const tags = (name: string): FieldDefinition =>
  field(name, "json", { interface: "tags" });

/** A JSON array of strings or objects, edited as code. */
const list = (name: string): FieldDefinition => field(name, "json");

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
    note: "Normalized Last.fm history with deterministic duplicate protection.",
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
      dateCreated,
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
      field("session_end_time", "timestamp", {
        required: true,
        indexed: true,
      }),
      field("duration_seconds", "integer", { required: true }),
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
      field("poster_url", "text"),
      field("rating", "integer"),
      dateUpdated,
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
    icon: "article",
    note: "Writings at /posts/<id>. Only published posts show.",
    displayTemplate: "{{title}}",
    fields: [
      primarySlug("id"),
      field("status", "string", {
        required: true,
        indexed: true,
        interface: "select-dropdown",
        choices: ["draft", "published", "unlisted"],
        defaultValue: "draft",
        maxLength: 16,
      }),
      field("title", "string", { required: true }),
      field("description", "text", { required: true }),
      field("published_at", "date", { required: true, indexed: true }),
      field("updated_at", "date"),
      tags("tags"),
      file("cover_image"),
      field("katex", "boolean", { required: true, defaultValue: false }),
      markdown("body", true),
      dateCreated,
      dateUpdated,
    ],
  },
  {
    collection: "pages",
    icon: "description",
    note: "Prose pages such as /about.",
    displayTemplate: "{{title}}",
    fields: [
      primarySlug("id", 64),
      field("title", "string", { required: true }),
      field("description", "text"),
      file("image"),
      field("image_alt", "string"),
      field("image_caption", "string"),
      markdown("body", true),
      dateUpdated,
    ],
  },
  {
    collection: "cv_entries",
    icon: "work_history",
    note: "Every CV entry. /cv, /cv/<id> and the PDF read from here.",
    displayTemplate: "{{logo.$thumbnail}} {{name}} ({{kind}})",
    fields: [
      primarySlug("id"),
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
      field("name", "string", { required: true }),
      field("short", "string"),
      field("tagline", "string"),
      field("role", "string"),
      field("area", "string"),
      field("org", "string"),
      field("org_short", "string"),
      field("employment_type", "string", { maxLength: 24 }),
      field("category", "string", { maxLength: 24 }),
      field("status", "string", { maxLength: 16 }),
      field("location", "string"),
      field("start_date", "string", { required: true, maxLength: 10 }),
      field("end_date", "string", { maxLength: 10 }),
      field("grade", "string"),
      field("grade_note", "string"),
      field("association", "string"),
      field("url", "text"),
      field("repo", "string"),
      field("demo_video", "text"),
      file("logo"),
      field("logo_size", "float"),
      file("image"),
      file("cover"),
      field("featured", "boolean", { required: true, defaultValue: false }),
      tags("tags"),
      list("bullets"),
      tags("activities"),
      tags("related"),
      markdown("body"),
      dateUpdated,
    ],
  },
  {
    collection: "faves",
    icon: "favorite",
    note: "Favourite films, shows, podcasts, books, blogs, articles, videos.",
    displayTemplate: "{{image.$thumbnail}} {{title}}",
    sortField: "sort",
    fields: [
      primarySlug("id"),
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
      field("title", "string", { required: true }),
      field("creator", "string"),
      field("year", "string", { maxLength: 16 }),
      field("rating", "integer", { required: true, defaultValue: 5 }),
      field("url", "text"),
      field("tmdb_id", "integer"),
      field("image_url", "text"),
      file("image"),
      field("icon", "string", { maxLength: 16 }),
      field("comment", "text"),
      tags("categories"),
      list("favorite_episodes"),
      field("sort", "integer", { hidden: true }),
      dateUpdated,
    ],
  },
  {
    collection: "uses",
    icon: "construction",
    note: "The /uses tree. parent nests a row under another.",
    displayTemplate: "{{logo.$thumbnail}} {{name}}",
    sortField: "sort",
    fields: [
      primarySlug("id"),
      field("section", "string", { required: true, indexed: true }),
      field("subsection", "string"),
      field("parent", "string", { indexed: true }),
      field("name", "string", { required: true }),
      field("url", "text"),
      field("description", "string"),
      file("logo"),
      field("referral", "boolean", { required: true, defaultValue: false }),
      field("sort", "integer", { hidden: true }),
      dateUpdated,
    ],
  },
  {
    collection: "socials",
    icon: "share",
    note: "Accounts. Primary ones show on the home page.",
    displayTemplate: "{{logo.$thumbnail}} {{label}}",
    sortField: "sort",
    fields: [
      primarySlug("id", 32),
      field("label", "string", { required: true }),
      field("handle", "string", { required: true }),
      field("url", "text", { required: true }),
      file("logo"),
      field("primary", "boolean", { required: true, defaultValue: false }),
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

export async function applyPersonalDataSchema(): Promise<void> {
  const directus = getPersonalDataDirectus();
  const collections =
    await directus.request<CollectionMetadata[]>("/collections");
  const existingCollections = new Set(
    collections.map((entry) => entry.collection),
  );

  for (const definition of PERSONAL_DATA_SCHEMA) {
    if (!existingCollections.has(definition.collection)) {
      const [primaryKey, ...remainingFields] = definition.fields;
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
          },
          schema: {},
          fields: [primaryKey, ...remainingFields],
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
