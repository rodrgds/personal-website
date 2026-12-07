// Site content edited in Payload (the cms/ app): posts, prose pages, faves,
// uses and socials. Reads are cached (see cachedLoader), and an edit shows on
// the next load: Payload calls /api/refresh after a save, which expires them.

import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../json";
import { getStore } from "../personal-data/store";
import { lexicalToMarkdown, type LexicalState } from "./lexical";

const TTL_MS = 60_000;

/** A relation's id as text. Payload gives the id at depth 0 and the related
 * document at depth 1. */
export function relationId(value: JsonValue | undefined): string | null {
  const id = value !== undefined && isJsonObject(value) ? value.id : value;
  if (isJsonNumber(id)) return String(id);
  return isJsonString(id) && id ? id : null;
}

/** The texts of a Payload list field (rows of `{ text }`), in order. */
export function texts(value: JsonValue | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isJsonObject(item) && isJsonString(item.text) && item.text.trim()
      ? [item.text]
      : [],
  );
}

/** Payload stores rich text as a Lexical editor state: a root node. */
function isLexicalState(value: JsonObject): value is JsonObject & LexicalState {
  const root = value.root;
  return root !== undefined && isJsonObject(root) && isJsonString(root.type);
}

/** A Payload rich text field as the site's Markdown. */
export function markdownOf(value: JsonValue | undefined): string {
  if (value === undefined || !isJsonObject(value)) return "";
  return isLexicalState(value) ? lexicalToMarkdown(value) : "";
}

/** YYYY-MM-DD of a Payload date. Dates are stored in UTC: the admin picks
 * noon and the Directus import midnight, so the UTC day is the one chosen. */
export function dayOf(value: JsonValue | undefined): string {
  return isJsonString(value) ? value.slice(0, 10) : "";
}

const expirers = new Set<() => void>();

/** After an edit in Payload (src/pages/api/refresh.ts): the next read of
 * each loader waits for Payload, its last copy still the fallback. */
export function expireContent(): void {
  for (const expire of expirers) expire();
}

/**
 * A cached loader. A copy over a minute old is served while a new one loads
 * behind it, so visits never wait for Payload once it has a copy. After an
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

/** Every document of a collection. Rich text needs depth 1, so its links and
 * uploads come filled in; relations are read with relationId() either way. */
function readCollection<T extends JsonObject>(
  collection: string,
  options: { sort?: string[]; filter?: JsonObject; depth?: number } = {},
): Promise<T[]> {
  return getStore().readAll<T>(collection, {
    sort: options.sort,
    filter: options.filter,
    depth: options.depth ?? 0,
    limit: 500,
  });
}

function strings(value: JsonValue | undefined): string[] {
  return Array.isArray(value) ? value.filter(isJsonString) : [];
}

/** Ids by their Payload id, to turn a relation back into a slug. */
function slugsById(rows: Array<{ id: number; slug: string }>) {
  return new Map(rows.map((row) => [String(row.id), row.slug]));
}

// --------------------------------------------------------------------------
// Posts

export interface Post {
  /** The slug, as in /posts/<id>. */
  id: string;
  /** The Payload document id, for edit links. */
  cmsId: number;
  status: "draft" | "published" | "unlisted";
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string | null;
  tags: string[];
  /** Payload media id of the cover. */
  coverImage: string | null;
  katex: boolean;
  body: string;
}

interface PostDoc extends JsonObject {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  unlisted: boolean | null;
  tags: string[] | null;
  coverImage: JsonValue;
  katex: boolean | null;
  body: JsonValue;
}

/**
 * The day a post was last saved (Payload's automatic `updatedAt`), or null
 * when that is not after the day it was published.
 */
export function updatedDay(
  publishedAt: string,
  dateUpdated: JsonValue | undefined,
): string | null {
  if (!isJsonString(dateUpdated)) return null;
  const day = dateUpdated.slice(0, 10);
  return day > publishedAt.slice(0, 10) ? day : null;
}

function toPost(doc: PostDoc): Post {
  const publishedAt = dayOf(doc.publishedAt);
  return {
    id: doc.slug,
    cmsId: doc.id,
    status: doc.unlisted === true ? "unlisted" : "published",
    title: doc.title,
    description: doc.description ?? "",
    publishedAt,
    updatedAt: updatedDay(publishedAt, doc.updatedAt),
    tags: strings(doc.tags),
    coverImage: relationId(doc.coverImage),
    katex: doc.katex === true,
    body: markdownOf(doc.body),
  };
}

/** Published posts, unlisted ones included, newest first. Drafts never
 * leave Payload. */
const getVisiblePosts = cachedLoader("posts", async () =>
  (
    await readCollection<PostDoc>("posts", {
      sort: ["-publishedAt"],
      filter: { _status: { _eq: "published" } },
      depth: 1,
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
  /** The slug, such as `about`. */
  id: string;
  cmsId: number;
  title: string;
  description: string;
  /** Payload media id of the picture above the text. */
  image: string | null;
  imageAlt: string;
  imageCaption: string;
  body: string;
}

interface PageDoc extends JsonObject {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  image: JsonValue;
  imageAlt: string | null;
  imageCaption: string | null;
  body: JsonValue;
}

/** Every published page. */
export const getPages = cachedLoader("pages", async () =>
  (
    await readCollection<PageDoc>("pages", {
      filter: { _status: { _eq: "published" } },
      depth: 1,
    })
  ).map((doc): Page => ({
    id: doc.slug,
    cmsId: doc.id,
    title: doc.title,
    description: doc.description ?? "",
    image: relationId(doc.image),
    imageAlt: doc.imageAlt ?? "",
    imageCaption: doc.imageCaption ?? "",
    body: markdownOf(doc.body),
  })),
);

export async function getPage(id: string): Promise<Page | undefined> {
  return (await getPages()).find((page) => page.id === id);
}

// --------------------------------------------------------------------------
// Socials

export interface SocialAccount {
  /** The slug. */
  id: string;
  cmsId: number;
  label: string;
  handle: string;
  url: string;
  /** Payload media id of the logo. */
  logo: string | null;
  primary: boolean;
}

interface SocialDoc extends JsonObject {
  id: number;
  slug: string;
  label: string;
  handle: string;
  url: string;
  logo: JsonValue;
  primary: boolean | null;
}

export const getSocials = cachedLoader("socials", async () =>
  (await readCollection<SocialDoc>("socials", { sort: ["_order"] })).map(
    (doc): SocialAccount => ({
      id: doc.slug,
      cmsId: doc.id,
      label: doc.label,
      handle: doc.handle,
      url: doc.url,
      logo: relationId(doc.logo),
      primary: doc.primary === true,
    }),
  ),
);

// --------------------------------------------------------------------------
// Uses

export interface UsesItem {
  /** The slug. */
  id: string;
  cmsId: number;
  name: string;
  /** The slug of the item this sits under; null for a top-level one. */
  parent: string | null;
  /** Set on top-level items; children take their parent's. */
  section: string | null;
  subsection: string | null;
  url: string | null;
  description: string | null;
  /** Payload media id of the logo. */
  logo: string | null;
  referral: boolean;
}

interface UsesDoc extends JsonObject {
  id: number;
  slug: string;
  name: string;
  parent: JsonValue;
  section: string | null;
  subsection: string | null;
  url: string | null;
  description: string | null;
  logo: JsonValue;
  referral: boolean | null;
  hidden: boolean | null;
}

/** Every item not hidden, in their dragged order. */
export const getUses = cachedLoader("uses", async () => {
  // Hidden items are read too, so a parent always resolves to its slug.
  const docs = await readCollection<UsesDoc>("uses", { sort: ["_order"] });
  const slugs = slugsById(docs);
  return docs
    .filter((doc) => doc.hidden !== true)
    .map((doc): UsesItem => ({
      id: doc.slug,
      cmsId: doc.id,
      name: doc.name,
      parent: slugs.get(relationId(doc.parent) ?? "") ?? null,
      section: doc.section,
      subsection: doc.subsection,
      url: doc.url,
      description: doc.description,
      logo: relationId(doc.logo),
      referral: doc.referral === true,
    }));
});

// --------------------------------------------------------------------------
// Faves

export interface Fave {
  /** The slug. */
  id: string;
  cmsId: number;
  kind: string;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number;
  url: string | null;
  /** Payload media id of the poster or cover. */
  image: string | null;
  icon: string | null;
  comment: string | null;
}

interface FaveDoc extends JsonObject {
  id: number;
  slug: string;
  kind: string;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number | null;
  url: string | null;
  image: JsonValue;
  icon: string | null;
  comment: string | null;
}

/** Every fave not hidden, in their dragged order. */
export const getFaves = cachedLoader("faves", async () =>
  (
    await readCollection<FaveDoc>("faves", {
      sort: ["_order"],
      filter: { hidden: { _neq: true } },
    })
  ).map((doc): Fave => ({
    id: doc.slug,
    cmsId: doc.id,
    kind: doc.kind,
    title: doc.title,
    creator: doc.creator,
    year: doc.year,
    rating: Math.min(5, Math.max(0, Number(doc.rating) || 0)),
    url: doc.url,
    image: relationId(doc.image),
    icon: doc.icon,
    comment: doc.comment,
  })),
);
