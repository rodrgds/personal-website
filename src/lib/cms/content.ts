// Site content edited in Directus: posts, prose pages, faves, uses and
// socials. Reads are cached for a minute and the last good copy is kept if
// Directus is briefly down, so an edit shows within a minute without a deploy.

import { isJsonString, type JsonObject, type JsonValue } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";

const TTL_MS = 60_000;

/**
 * A cached loader: one read a minute at most, and the last good copy when a
 * refresh fails.
 */
export function cachedLoader<T>(
  name: string,
  load: () => Promise<T>,
): () => Promise<T> {
  let value: { data: T; at: number } | undefined;
  let running: Promise<T> | undefined;
  return () => {
    if (value && Date.now() - value.at < TTL_MS) {
      return Promise.resolve(value.data);
    }
    running ??= load()
      .then((data) => {
        value = { data, at: Date.now() };
        return data;
      })
      .catch((error: Error) => {
        if (!value) throw error;
        console.warn(`[cms] ${name}: serving the last copy`, error);
        return value.data;
      })
      .finally(() => {
        running = undefined;
      });
    return running;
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
  updated_at: string | null;
  tags: string[] | null;
  cover_image: string | null;
  katex: boolean | null;
  body: string;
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
    updatedAt: row.updated_at ? String(row.updated_at).slice(0, 10) : null,
    tags: strings(row.tags),
    coverImage: row.cover_image,
    katex: row.katex === true,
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
// Faves

export const FAVE_KINDS = [
  ["movies", "Movies"],
  ["shows", "Shows"],
  ["podcasts", "Podcasts"],
  ["books", "Books"],
  ["blogs", "Blogs"],
  ["articles", "Articles"],
  ["videos", "Videos"],
  ["cool", "Cool stuff"],
] as const;

export type FaveKind = (typeof FAVE_KINDS)[number][0];

export interface FaveEpisode {
  number?: string;
  guest?: string;
  title: string;
}

export interface Fave {
  id: string;
  kind: FaveKind;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number;
  url: string | null;
  tmdbId: number | null;
  imageUrl: string | null;
  image: string | null;
  icon: string | null;
  comment: string | null;
  categories: string[];
  favoriteEpisodes: FaveEpisode[];
}

interface FaveRow extends JsonObject {
  id: string;
  kind: string;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number | null;
  url: string | null;
  tmdb_id: number | null;
  image_url: string | null;
  image: string | null;
  icon: string | null;
  comment: string | null;
  categories: string[] | null;
  favorite_episodes: JsonObject[] | null;
}

function isFaveKind(value: string): value is FaveKind {
  return FAVE_KINDS.some(([kind]) => kind === value);
}

function toFave(row: FaveRow): Fave[] {
  const kind = row.kind;
  if (!isFaveKind(kind)) return [];
  return [
    {
      id: row.id,
      kind,
      title: row.title,
      creator: row.creator,
      year: row.year,
      rating: row.rating ?? 0,
      url: row.url,
      tmdbId: row.tmdb_id,
      imageUrl: row.image_url,
      image: row.image,
      icon: row.icon,
      comment: row.comment,
      categories: strings(row.categories),
      favoriteEpisodes: (row.favorite_episodes ?? []).flatMap((episode) =>
        isJsonString(episode.title)
          ? [
              {
                title: episode.title,
                number: isJsonString(episode.number)
                  ? episode.number
                  : undefined,
                guest: isJsonString(episode.guest) ? episode.guest : undefined,
              },
            ]
          : [],
      ),
    },
  ];
}

export const getFaves = cachedLoader("faves", async () =>
  (await readCollection<FaveRow>("faves", { sort: ["sort", "title"] })).flatMap(
    toFave,
  ),
);

// --------------------------------------------------------------------------
// Uses

export interface UsesItem {
  id: string;
  section: string;
  subsection: string | null;
  parent: string | null;
  name: string;
  url: string | null;
  description: string | null;
  /** Directus file id of the logo. */
  logo: string | null;
  referral: boolean;
  children: UsesItem[];
}

interface UsesRow extends JsonObject {
  id: string;
  section: string;
  subsection: string | null;
  parent: string | null;
  name: string;
  url: string | null;
  description: string | null;
  logo: string | null;
  referral: boolean | null;
}

export interface UsesGroup {
  section: string;
  subsection: string | null;
  items: UsesItem[];
}

const loadUses = cachedLoader("uses", () =>
  readCollection<UsesRow>("uses", { sort: ["sort"] }),
);

/** The uses tree, grouped by section and subsection in their saved order. */
export async function getUses(): Promise<UsesGroup[]> {
  const rows = await loadUses();
  const items = new Map<string, UsesItem>(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        section: row.section,
        subsection: row.subsection,
        parent: row.parent,
        name: row.name,
        url: row.url,
        description: row.description,
        logo: row.logo,
        referral: row.referral === true,
        children: [],
      },
    ]),
  );
  const groups: UsesGroup[] = [];
  for (const item of items.values()) {
    const parent = item.parent ? items.get(item.parent) : undefined;
    if (parent) {
      parent.children.push(item);
      continue;
    }
    let group = groups.find(
      (entry) =>
        entry.section === item.section && entry.subsection === item.subsection,
    );
    if (!group) {
      group = { section: item.section, subsection: item.subsection, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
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
  primary: boolean | null;
}

export const getSocials = cachedLoader("socials", async () =>
  (await readCollection<SocialRow>("socials", { sort: ["sort"] })).map(
    (row): SocialAccount => ({
      id: row.id,
      label: row.label,
      handle: row.handle,
      url: row.url,
      logo: row.logo,
      primary: row.primary === true,
    }),
  ),
);
