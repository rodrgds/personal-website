// Site content edited in Directus: posts, prose pages, faves, uses and
// socials, read from Directus itself. Reads are cached (see cachedLoader),
// and an edit shows on the next load: the "Refresh the site" flow calls
// /api/refresh, which expires them.

import { isJsonString, type JsonObject, type JsonValue } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";

const TTL_MS = 60_000;

/** Directus returns booleans from this database as 0 and 1. */
export type DirectusBoolean = boolean | number | null;

export function isTrue(value: DirectusBoolean): boolean {
  return value === true || value === 1;
}

const expirers = new Set<() => void>();

/** After an edit in Directus (src/pages/api/refresh.ts): the next read of
 * each loader waits for Directus, its last copy still the fallback. */
export function expireContent(): void {
  for (const expire of expirers) expire();
}

/**
 * A cached loader. A copy over a minute old is served while a new one loads
 * behind it, so visits never wait for Directus once it has a copy. After an
 * edit the next read waits for a copy read after the edit, so a reload after
 * saving shows the change. A failed read keeps serving the last good copy.
 */
export function cachedLoader<T>(
  name: string,
  load: () => Promise<T>,
): () => Promise<T> {
  // Bumped by each edit; a copy read before the latest edit is not served.
  let edits = 0;
  let value: { data: T; at: number; edits: number } | undefined;
  let running: { edits: number; data: Promise<T> } | undefined;
  expirers.add(() => {
    edits += 1;
  });
  const refresh = (): Promise<T> => {
    if (running?.edits === edits) return running.data;
    const after = edits;
    // A read already under way may predate the edit: read again after it.
    const previous = running?.data.catch(() => undefined);
    const data = (previous ?? Promise.resolve())
      .then(load)
      .then((loaded) => {
        value = { data: loaded, at: Date.now(), edits: after };
        return loaded;
      })
      .catch((error: Error) => {
        if (!value) throw error;
        console.warn(`[cms] ${name}: serving the last copy`, error);
        return value.data;
      })
      .finally(() => {
        if (running?.data === data) running = undefined;
      });
    running = { edits: after, data };
    return data;
  };
  return () => {
    if (!value || value.edits !== edits) return refresh();
    if (Date.now() - value.at >= TTL_MS) {
      refresh().catch(() => undefined);
    }
    return Promise.resolve(value.data);
  };
}

async function readCollection<T extends JsonObject>(
  collection: string,
  options: { sort?: string[]; filter?: JsonObject } = {},
): Promise<T[]> {
  return getPersonalDataDirectus().readAll<T>(collection, {
    fields: ["*"],
    sort: options.sort,
    filter: options.filter,
    limit: 500,
  });
}

function strings(value: JsonValue): string[] {
  return Array.isArray(value) ? value.filter(isJsonString) : [];
}

// --------------------------------------------------------------------------
// Posts

export interface Post {
  id: string;
  status: "draft" | "published" | "unlisted";
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string | null;
  tags: string[];
  coverImage: string | null;
  katex: boolean;
  body: string;
}

interface PostRow extends JsonObject {
  id: string;
  status: string;
  title: string;
  description: string;
  published_at: string;
  date_updated: string | null;
  tags: string[] | null;
  cover_image: string | null;
  katex: DirectusBoolean;
  body: string;
}

/**
 * The day a post was last saved in Directus (its automatic `date_updated`),
 * or null when that is not after the day it was published.
 */
export function updatedDay(
  publishedAt: string,
  dateUpdated: JsonValue | undefined,
): string | null {
  if (!isJsonString(dateUpdated)) return null;
  const day = dateUpdated.slice(0, 10);
  return day > publishedAt.slice(0, 10) ? day : null;
}

function toPost(row: PostRow): Post {
  return {
    id: row.id,
    status:
      row.status === "published" || row.status === "unlisted"
        ? row.status
        : "draft",
    title: row.title,
    description: row.description ?? "",
    publishedAt: String(row.published_at ?? "").slice(0, 10),
    updatedAt: updatedDay(String(row.published_at ?? ""), row.date_updated),
    tags: strings(row.tags),
    coverImage: row.cover_image,
    katex: isTrue(row.katex),
    body: row.body ?? "",
  };
}

/** Published and unlisted posts, newest first. Drafts never leave Directus. */
const getVisiblePosts = cachedLoader("posts", async () =>
  (
    await readCollection<PostRow>("posts", {
      sort: ["-published_at"],
      filter: { status: { _in: ["published", "unlisted"] } },
    })
  ).map(toPost),
);

/** Posts listed on the home page and in RSS. */
export async function getPosts(): Promise<Post[]> {
  return (await getVisiblePosts()).filter(
    (post) => post.status === "published",
  );
}

/** The view transition name a post's title shares between the home list
 * and its own page, so the title moves from one to the other. */
export function postTitleTransition(id: string): string {
  return `post-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export async function getPost(id: string): Promise<Post | undefined> {
  return (await getVisiblePosts()).find((post) => post.id === id);
}

// --------------------------------------------------------------------------
// Pages

export interface Page {
  id: string;
  title: string;
  description: string;
  image: string | null;
  imageAlt: string;
  imageCaption: string;
  body: string;
}

interface PageRow extends JsonObject {
  id: string;
  title: string;
  description: string | null;
  image: string | null;
  image_alt: string | null;
  image_caption: string | null;
  body: string;
}

const loadPages = cachedLoader("pages", () => readCollection<PageRow>("pages"));

export async function getPage(id: string): Promise<Page | undefined> {
  const pages = await loadPages();
  const row = pages.find((page) => page.id === id);
  return row
    ? {
        id: row.id,
        title: row.title,
        description: row.description ?? "",
        image: row.image,
        imageAlt: row.image_alt ?? "",
        imageCaption: row.image_caption ?? "",
        body: row.body ?? "",
      }
    : undefined;
}

// --------------------------------------------------------------------------
// Socials

export interface SocialAccount {
  id: string;
  label: string;
  handle: string;
  url: string;
  /** Directus file id of the logo. */
  logo: string | null;
  primary: boolean;
}

interface SocialRow extends JsonObject {
  id: string;
  label: string;
  handle: string;
  url: string;
  logo: string | null;
  primary: DirectusBoolean;
}

export const getSocials = cachedLoader("socials", async () =>
  (await readCollection<SocialRow>("socials", { sort: ["sort"] })).map(
    (row): SocialAccount => ({
      id: row.id,
      label: row.label,
      handle: row.handle,
      url: row.url,
      logo: row.logo,
      primary: isTrue(row.primary),
    }),
  ),
);

// --------------------------------------------------------------------------
// Uses

export interface UsesItem {
  id: string;
  name: string;
  /** The item this sits under; null for a top-level one. */
  parent: string | null;
  /** Set on top-level items; children take their parent's. */
  section: string | null;
  subsection: string | null;
  url: string | null;
  description: string | null;
  /** Directus file id of the logo. */
  logo: string | null;
  referral: boolean;
}

interface UsesRow extends JsonObject {
  id: string;
  name: string;
  parent: string | null;
  section: string | null;
  subsection: string | null;
  url: string | null;
  description: string | null;
  logo: string | null;
  referral: DirectusBoolean;
}

/** Every item not hidden, in their dragged order. */
export const getUses = cachedLoader("uses", async () =>
  (
    await readCollection<UsesRow>("uses", {
      sort: ["sort", "name"],
      filter: { hidden: { _neq: true } },
    })
  ).map((row): UsesItem => ({
    id: row.id,
    name: row.name,
    parent: row.parent,
    section: row.section,
    subsection: row.subsection,
    url: row.url,
    description: row.description,
    logo: row.logo,
    referral: isTrue(row.referral),
  })),
);

// --------------------------------------------------------------------------
// Faves

export interface Fave {
  id: string;
  kind: string;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number;
  url: string | null;
  /** A Directus file id, or an old outside link. */
  image: string | null;
  icon: string | null;
  comment: string | null;
}

interface FaveRow extends JsonObject {
  id: string;
  kind: string;
  title: string;
  creator: string | null;
  year: string | number | null;
  rating: number | null;
  url: string | null;
  image: string | null;
  image_url: string | null;
  icon: string | null;
  comment: string | null;
}

/** Every fave not hidden, in their dragged order. */
export const getFaves = cachedLoader("faves", async () =>
  (
    await readCollection<FaveRow>("faves", {
      sort: ["sort", "title"],
      filter: { hidden: { _neq: true } },
    })
  ).map((row): Fave => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    creator: row.creator,
    year: row.year === null ? null : String(row.year),
    rating: Math.min(5, Math.max(0, Number(row.rating) || 0)),
    url: row.url,
    image: row.image ?? row.image_url,
    icon: row.icon,
    comment: row.comment,
  })),
);
