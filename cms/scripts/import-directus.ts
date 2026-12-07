/**
 * Copies Directus into Payload. It only reads Directus (GET requests).
 * IMPORT names the parts, comma-separated:
 *
 * - `content`: empties Payload's content collections and media, then copies
 *   them again. It replaces edits made in Payload, so it also needs
 *   REPLACE_CONTENT=yes.
 * - `synced`: copies the synced tables' rows that Payload does not have yet,
 *   leaving existing ones alone; run it again after the switch to pick up
 *   rows Directus received in between.
 *
 *   IMPORT=content,synced REPLACE_CONTENT=yes bun run import:directus
 *
 * DIRECTUS_URL and DIRECTUS_ACCESS_TOKEN come from the environment, or else
 * the site's .env.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { editorConfigFactory } from "@payloadcms/richtext-lexical";
import type { CollectionSlug, JsonObject, Payload } from "payload";
import { getPayload } from "payload";

import { SYNCED } from "../src/collections/synced";
import config from "../src/payload.config";
import { type Files, markdownToLexical } from "./markdown";

// The Directus rows this reads, as its API returns them (booleans as 0/1).
type Text = string | null;
type Flag = boolean | 0 | 1 | null;
type List = string[] | null;
interface DirectusFolder {
  id: string;
  name: string;
}
interface DirectusFile {
  id: string;
  filename_download: Text;
  type: Text;
  folder: Text;
  tags: List;
  title: Text;
  description: Text;
  dark_variant: Text;
}
interface DirectusHomepage {
  title: string;
  image: Text;
  image_alt: Text;
  bio_markdown: Text;
  writings_heading: Text;
}
interface DirectusPost {
  id: string;
  title: string;
  status: string;
  description: Text;
  body: Text;
  published_at: string;
  date_created: string | null;
  date_updated: string | null;
  katex: Flag;
  tags: List;
  cover_image: Text;
}
interface DirectusPage {
  id: string;
  title: string;
  description: Text;
  body: Text;
  image: Text;
  image_alt: Text;
  image_caption: Text;
}
interface DirectusCvEntry {
  id: string;
  kind: string;
  name: string;
  short: Text;
  tagline: Text;
  blurb: Text;
  role: Text;
  area: Text;
  org: Text;
  org_short: Text;
  employment_type: Text;
  category: Text;
  status: Text;
  location: Text;
  start_date: Text;
  end_date: Text;
  grade: Text;
  grade_note: Text;
  association: Text;
  url: Text;
  repo: Text;
  demo_video: Text;
  logo: Text;
  logo_size: number | null;
  image: Text;
  cover: Text;
  bullets: List;
  activities: List;
  related: List;
  body: Text;
  featured: Flag;
  hidden: Flag;
  tags: List;
}
interface DirectusCvSkill {
  id: string;
  label: string;
  items: List;
}
interface DirectusUse {
  id: string;
  name: string;
  parent: Text;
  logo: Text;
  section: Text;
  subsection: Text;
  url: Text;
  description: Text;
  referral: Flag;
  hidden: Flag;
}
interface DirectusFave {
  id: string;
  kind: string;
  title: string;
  creator: Text;
  year: Text;
  rating: number | null;
  url: Text;
  icon: Text;
  image: Text;
  tmdb_id: number | null;
  comment: Text;
  favorite_episodes: { number: Text; title: Text }[] | null;
  hidden: Flag;
  categories: List;
}
interface DirectusSocial {
  id: string;
  label: string;
  handle: string;
  url: string;
  logo: Text;
  primary: Flag;
}

const siteEnv = new URL("../../.env", import.meta.url);
const rootEnv = existsSync(siteEnv)
  ? parseEnv(readFileSync(siteEnv, "utf8"))
  : {};
const DIRECTUS_URL = (
  process.env.DIRECTUS_INTERNAL_URL ??
  process.env.DIRECTUS_URL ??
  rootEnv.DIRECTUS_URL
)?.replace(/\/$/, "");
const TOKEN =
  process.env.DIRECTUS_ACCESS_TOKEN ?? rootEnv.DIRECTUS_ACCESS_TOKEN;
if (!DIRECTUS_URL || !TOKEN) {
  throw new Error("DIRECTUS_URL and DIRECTUS_ACCESS_TOKEN must be set");
}
const PARTS = new Set((process.env.IMPORT ?? "").split(",").filter(Boolean));
if (
  PARTS.size === 0 ||
  [...PARTS].some((part) => !["content", "synced"].includes(part))
) {
  throw new Error("Set IMPORT to content, synced or content,synced");
}
if (PARTS.has("content") && process.env.REPLACE_CONTENT !== "yes") {
  throw new Error(
    "IMPORT=content replaces Payload's content: set REPLACE_CONTENT=yes",
  );
}
/** Writes made here must not ask the site to refresh, row by row. */
const context = { skipRefresh: true };

/** GETs only, so a retry is safe. Directus closes idle keep-alive sockets
 * while a page of rows is being written here, and the next read can land on
 * one ("other side closed"). */
async function get(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, {
        headers: { Authorization: `Bearer ${TOKEN}` },
      });
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

async function directus<T>(path: string): Promise<T> {
  const response = await get(`${DIRECTUS_URL}${path}`);
  if (!response.ok) throw new Error(`GET ${path}: ${response.status}`);
  const body: { data: T } = await response.json();
  return body.data;
}

const items = <T>(collection: string, sort = "sort") =>
  directus<T[]>(`/items/${collection}?limit=-1&sort=${sort}`);

const str = (value: Text) => value || undefined;
const bool = (value: Flag) => value === true || value === 1;
const strings = (value: List) => value ?? [];
/** The value when it is one of the options, for Payload's select fields. */
const pick = <T extends string>(value: Text, options: readonly T[]) =>
  options.find((option) => option === value);
const textRows = (value: List) => strings(value).map((text) => ({ text }));
/** Directus keeps CV dates as YYYY-MM (or YYYY); Payload wants a date. */
const month = (value: Text) => {
  const s = str(value);
  if (!s) return undefined;
  const [year, m = "01"] = s.split("-");
  return `${year}-${m.padStart(2, "0")}-01T00:00:00.000Z`;
};

const CONTENT: CollectionSlug[] = [
  "posts",
  "pages",
  "cv-entries",
  "cv-skills",
  "uses",
  "faves",
  "socials",
];

async function emptyLocal(payload: Payload) {
  for (const collection of [...CONTENT, "media", "payload-folders"] as const) {
    await payload.delete({
      context,
      collection,
      where: { id: { exists: true } },
      overrideAccess: true,
    });
  }
}

async function importFiles(payload: Payload): Promise<Files> {
  const folders = await directus<DirectusFolder[]>(
    "/folders?fields=id,name&limit=-1",
  );
  const folderIds = new Map<string, number>();
  for (const folder of folders) {
    const created = await payload.create({
      context,
      collection: "payload-folders",
      data: { name: folder.name, folderType: ["media"] },
    });
    folderIds.set(folder.id, created.id);
  }
  const logoFolder = folders.find((f) => f.name === "Logos")?.id;

  const files = await directus<DirectusFile[]>(
    "/files?limit=-1&fields=id,filename_download,type,folder,tags,title,description,dark_variant,filesize",
  );
  const ids = new Map<string, number>();
  const logos = new Set<string>();
  for (const [index, file] of files.entries()) {
    const id = file.id;
    const response = await get(`${DIRECTUS_URL}/assets/${id}`);
    if (!response.ok) {
      console.warn(`skipped file ${id}: ${response.status}`);
      continue;
    }
    const data = Buffer.from(await response.arrayBuffer());
    const tags = strings(file.tags);
    const title = str(file.title);
    const created = await payload.create({
      context,
      collection: "media",
      data: {
        directusId: id,
        alt:
          str(file.description) ?? (title?.includes("/") ? undefined : title),
        contrast: (["white", "black", "monochrome"] as const).find((tone) =>
          tags.includes(tone),
        ),
        folder: file.folder ? folderIds.get(file.folder) : undefined,
      },
      file: {
        data,
        mimetype: str(file.type) ?? "application/octet-stream",
        name: str(file.filename_download) ?? `${id}.bin`,
        size: data.length,
      },
    });
    ids.set(id, created.id);
    if (file.folder === logoFolder) logos.add(id);
    if ((index + 1) % 25 === 0)
      console.log(`files ${index + 1}/${files.length}`);
  }
  for (const file of files) {
    const own = ids.get(file.id);
    const dark = file.dark_variant ? ids.get(file.dark_variant) : undefined;
    if (own && dark) {
      await payload.update({
        context,
        collection: "media",
        id: own,
        data: { darkVariant: dark },
      });
    }
  }
  return { ids, logos, alts: new Map() };
}

async function importContent(payload: Payload) {
  const bodyField = payload.collections.posts.config.flattenedFields.find(
    (field) => field.name === "body",
  );
  if (bodyField?.type !== "richText") throw new Error("posts.body is gone");
  const editorConfig = editorConfigFactory.fromField({ field: bodyField });

  console.log("emptying local content");
  await emptyLocal(payload);

  console.log("files");
  const files = await importFiles(payload);
  const media = (value: Text) => (value ? files.ids.get(value) : undefined);
  const md = (value: Text) => {
    const source = str(value);
    return source ? markdownToLexical(source, files, editorConfig) : undefined;
  };
  const mdRequired = (value: Text, where: string) => {
    const state = md(value);
    if (!state) throw new Error(`${where} has no body`);
    return state;
  };

  const homepage = await directus<DirectusHomepage>("/items/homepage");
  await payload.updateGlobal({
    context,
    slug: "homepage",
    data: {
      title: homepage.title,
      image: media(homepage.image),
      imageAlt: str(homepage.image_alt),
      bio: mdRequired(homepage.bio_markdown, "homepage"),
      writingsHeading: str(homepage.writings_heading),
      _status: "published",
    },
  });

  for (const post of await items<DirectusPost>("posts", "published_at")) {
    await payload.create({
      context,
      collection: "posts",
      data: {
        title: post.title,
        slug: post.id,
        description: post.description ?? "",
        body: mdRequired(post.body, `post ${post.id}`),
        publishedAt: post.published_at,
        // The site shows "updated" from this, so keep Directus' own dates.
        createdAt: post.date_created ?? post.published_at,
        updatedAt: post.date_updated ?? post.published_at,
        unlisted: post.status === "unlisted",
        katex: bool(post.katex),
        tags: strings(post.tags),
        coverImage: media(post.cover_image),
        _status: post.status === "draft" ? "draft" : "published",
      },
    });
  }

  for (const page of await items<DirectusPage>("pages", "id")) {
    await payload.create({
      context,
      collection: "pages",
      data: {
        slug: page.id,
        title: page.title,
        description: str(page.description),
        body: mdRequired(page.body, `page ${page.id}`),
        image: media(page.image),
        imageAlt: str(page.image_alt),
        imageCaption: str(page.image_caption),
        _status: "published",
      },
    });
  }

  const cvIds = new Map<string, number>();
  const cvRows = await items<DirectusCvEntry>("cv_entries", "start_date");
  for (const entry of cvRows) {
    const created = await payload.create({
      context,
      collection: "cv-entries",
      data: {
        kind:
          pick(entry.kind, [
            "experience",
            "project",
            "education",
            "certification",
            "honor",
          ] as const) ?? "project",
        slug: entry.id,
        name: entry.name,
        short: str(entry.short),
        tagline: str(entry.tagline),
        blurb: str(entry.blurb),
        role: str(entry.role),
        area: str(entry.area),
        org: str(entry.org),
        orgShort: str(entry.org_short),
        employmentType: pick(entry.employment_type, [
          "full-time",
          "part-time",
          "internship",
          "freelance",
          "contract",
          "volunteer",
        ] as const),
        category: pick(entry.category, ["personal", "university"] as const),
        status: pick(entry.status, [
          "active",
          "wip",
          "paused",
          "archived",
        ] as const),
        location: str(entry.location),
        startDate: month(entry.start_date) ?? "1970-01-01T00:00:00.000Z",
        endDate: month(entry.end_date),
        grade: str(entry.grade),
        gradeNote: str(entry.grade_note),
        association: str(entry.association),
        url: str(entry.url),
        repo: str(entry.repo),
        demoVideo: str(entry.demo_video),
        logo: media(entry.logo),
        logoSize: entry.logo_size ?? undefined,
        image: media(entry.image),
        cover: media(entry.cover),
        bullets: textRows(entry.bullets),
        activities: textRows(entry.activities),
        body: md(entry.body),
        featured: bool(entry.featured),
        hidden: bool(entry.hidden),
        tags: strings(entry.tags),
      },
    });
    cvIds.set(entry.id, created.id);
  }
  for (const entry of cvRows) {
    const related = strings(entry.related).flatMap((id) => cvIds.get(id) ?? []);
    if (related.length > 0) {
      await payload.update({
        context,
        collection: "cv-entries",
        id: cvIds.get(entry.id) ?? 0,
        data: { related },
      });
    }
  }

  for (const skill of await items<DirectusCvSkill>("cv_skills")) {
    await payload.create({
      context,
      collection: "cv-skills",
      data: {
        slug: skill.id,
        label: skill.label,
        items: textRows(skill.items),
      },
    });
  }

  const useIds = new Map<string, number>();
  const useRows = await items<DirectusUse>("uses");
  for (const use of useRows) {
    const created = await payload.create({
      context,
      collection: "uses",
      data: {
        name: use.name,
        slug: use.id,
        logo: media(use.logo),
        section: str(use.section),
        subsection: str(use.subsection),
        url: str(use.url),
        description: str(use.description),
        referral: bool(use.referral),
        hidden: bool(use.hidden),
      },
    });
    useIds.set(use.id, created.id);
  }
  for (const use of useRows) {
    const parent = use.parent ? useIds.get(use.parent) : undefined;
    if (parent) {
      await payload.update({
        context,
        collection: "uses",
        id: useIds.get(use.id) ?? 0,
        data: { parent },
      });
    }
  }

  for (const fave of await items<DirectusFave>("faves")) {
    await payload.create({
      context,
      collection: "faves",
      data: {
        kind:
          pick(fave.kind, [
            "movies",
            "shows",
            "podcasts",
            "books",
            "blogs",
            "articles",
            "videos",
            "cool",
          ] as const) ?? "cool",
        slug: fave.id,
        title: fave.title,
        creator: str(fave.creator),
        year: str(fave.year),
        rating: fave.rating ?? 5,
        url: str(fave.url),
        icon: str(fave.icon),
        image: media(fave.image),
        tmdbId: fave.tmdb_id ?? undefined,
        comment: str(fave.comment),
        favoriteEpisodes: (fave.favorite_episodes ?? []).map((episode) => ({
          number: str(episode.number),
          title: str(episode.title),
        })),
        hidden: bool(fave.hidden),
        categories: strings(fave.categories),
      },
    });
  }

  for (const social of await items<DirectusSocial>("socials")) {
    await payload.create({
      context,
      collection: "socials",
      data: {
        label: social.label,
        slug: social.id,
        handle: social.handle,
        url: social.url,
        logo: media(social.logo),
        primary: bool(social.primary),
      },
    });
  }

  // Alt text written in the Markdown moves onto the media item, where
  // Payload keeps it, unless the file already had one.
  for (const [id, alt] of files.alts) {
    const doc = await payload.findByID({ collection: "media", id, depth: 0 });
    if (!doc.alt) {
      await payload.update({ collection: "media", id, context, data: { alt } });
    }
  }

  for (const collection of CONTENT) {
    const { totalDocs } = await payload.count({ collection });
    console.log(`${collection}: ${totalDocs}`);
  }
  console.log(`media: ${files.ids.size}`);
}

type Row = JsonObject;
const PAGE = 2000;

/**
 * Copies each synced table's rows that Payload lacks, by id. Directus
 * columns the collection does not declare are left out and reported.
 */
async function importSynced(payload: Payload) {
  for (const collection of SYNCED) {
    const slug = collection.slug;
    if (!isSyncedSlug(slug)) continue;
    const fields = new Map(
      payload.collections[slug].config.flattenedFields.map((field) => [
        field.name,
        field.type,
      ]),
    );
    const existing = await payload.find({
      collection: slug,
      pagination: false,
      depth: 0,
      select: { id: true },
    });
    const have = new Set(existing.docs.map((doc) => String(doc.id)));
    const dropped = new Map<string, number>();
    let created = 0;
    let seen = 0;
    for (let page = 1; ; page++) {
      const rows = await directus<Row[]>(
        `/items/${slug}?limit=${PAGE}&page=${page}&sort=id`,
      );
      seen += rows.length;
      const missing = rows.filter((row) => !have.has(String(row.id)));
      for (const row of missing) {
        const data: Row = {};
        for (const [key, value] of Object.entries(row)) {
          const type = fields.get(key);
          if (type === undefined) {
            if (value !== null) dropped.set(key, (dropped.get(key) ?? 0) + 1);
          } else {
            data[key] =
              type === "checkbox" ? value === true || value === 1 : value;
          }
        }
        await payload.create({
          collection: slug,
          context,
          // SAFETY: the keys are the collection's own fields (checked
          // above) with the values Directus stored for them.
          data: data as never,
        });
        created += 1;
      }
      if (rows.length < PAGE) break;
    }
    const lost = [...dropped].map(([key, count]) => `${key} (${count})`);
    console.log(
      `${slug}: ${seen} in Directus, ${created} copied` +
        (lost.length ? `; not copied: ${lost.join(", ")}` : ""),
    );
  }
}

type SyncedSlug =
  | "data_sources"
  | "sync_runs"
  | "music_scrobbles"
  | "music_recordings"
  | "workouts"
  | "routines"
  | "exercise_templates"
  | "health_days"
  | "sleep_sessions"
  | "contributions"
  | "github_repos"
  | "github_commits"
  | "watch_history"
  | "tmdb_titles"
  | "weather_days"
  | "heart_rate"
  | "thoughts";
const SYNCED_SLUGS = new Set<string>(
  SYNCED.map((collection) => collection.slug),
);
function isSyncedSlug(slug: string): slug is SyncedSlug {
  return SYNCED_SLUGS.has(slug);
}

async function main() {
  const payload = await getPayload({ config });
  if (PARTS.has("content")) await importContent(payload);
  if (PARTS.has("synced")) await importSynced(payload);
  process.exit(0);
}

await main();
