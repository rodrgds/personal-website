// Site content edited in Payload (the cms/ app): posts, faves,
// uses and socials. Reads are cached (see cachedLoader), and an edit shows on
// the next load: Payload calls /api/refresh after a save, which expires them.

import { isJsonString, type JsonObject, type JsonValue } from "../json";
import type {
  Fave as FaveDoc,
  Post as PostDoc,
  Social as SocialDoc,
  Use as UsesDoc,
} from "../../../cms/src/payload-types";
import { getStore } from "../personal-data/store";
import { cachedLoader } from "./cache";
import {
  vaultFaves,
  vaultPosts,
  vaultSocials,
  vaultUses,
} from "../vault/loaders";
import { isVault } from "../vault/store";
import { richTextOf, type MarkdownBody, type RichText } from "./richtext";
import { dayOf, relationId } from "./values";

/** Every document of a collection. Rich text needs depth 1, so its links and
 * uploads come filled in; relations are read with relationId() either way. */
function readCollection<T extends object>(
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
  /** The vault note it was read from (`site/posts/x.md`), for edit links;
   * unset with Payload. */
  notePath?: string;
  status: "draft" | "published" | "unlisted";
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string | null;
  tags: string[];
  /** Payload media id of the cover. */
  coverImage: string | null;
  body: RichText | null;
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
    body: richTextOf(doc.body),
  };
}

/** Published posts, unlisted and future ones included, newest first.
 * Drafts show only in a preview (getDraftPost). */
const getPublishedPosts = cachedLoader("posts", async () =>
  (
    await readCollection<PostDoc>("posts", {
      sort: ["-publishedAt"],
      filter: { _status: { _eq: "published" } },
      depth: 1,
    })
  ).map(toPost),
);

/** Published posts whose day has come: a post dated ahead shows from that
 * day (UTC), with no scheduler, since pages render on each request. */
async function getVisiblePosts(): Promise<Post[]> {
  const today = new Date().toISOString().slice(0, 10);
  const posts = isVault() ? await vaultPosts() : await getPublishedPosts();
  return posts.filter((post) => post.publishedAt <= today);
}

/** Posts listed on the home page and in RSS. */
export async function getPosts(): Promise<Post[]> {
  return (await getVisiblePosts()).filter(
    (post) => post.status === "published",
  );
}

/** A post's latest draft by Payload id, for a preview; never cached. */
export async function getDraftPost(cmsId: number): Promise<Post | undefined> {
  // The vault serves published notes only.
  if (isVault()) return undefined;
  const [doc] = await getStore().readAll<PostDoc>("posts", {
    filter: { id: { _eq: cmsId } },
    draft: true,
    depth: 1,
    limit: 1,
  });
  return doc
    ? toPost({ ...doc, slug: doc.slug || `draft-${doc.id}` })
    : undefined;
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
// Socials

export interface SocialAccount {
  /** The slug. */
  id: string;
  cmsId: number;
  /** The vault note it was read from (`site/posts/x.md`), for edit links;
   * unset with Payload. */
  notePath?: string;
  label: string;
  handle: string;
  url: string;
  /** Payload media id of the logo. */
  logo: string | null;
  primary: boolean;
}

const payloadSocials = cachedLoader("socials", async () =>
  (await readCollection<SocialDoc>("socials", { sort: ["_order"] })).map(
    (doc): SocialAccount => ({
      id: doc.slug,
      cmsId: doc.id,
      label: doc.label,
      handle: doc.handle,
      url: doc.url ?? null,
      logo: relationId(doc.logo),
      primary: doc.primary === true,
    }),
  ),
);

export function getSocials(): Promise<SocialAccount[]> {
  return isVault() ? vaultSocials() : payloadSocials();
}

// --------------------------------------------------------------------------
// Uses

export interface UsesItem {
  /** The slug. */
  id: string;
  cmsId: number;
  /** The vault note it was read from (`site/posts/x.md`), for edit links;
   * unset with Payload. */
  notePath?: string;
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

/** Every item not hidden, in their dragged order. */
export function getUses(): Promise<UsesItem[]> {
  return isVault() ? vaultUses() : payloadUses();
}

const payloadUses = cachedLoader("uses", async () => {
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
      section: doc.section ?? null,
      subsection: doc.subsection ?? null,
      url: doc.url ?? null,
      description: doc.description ?? null,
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
  /** The vault note it was read from (`site/posts/x.md`), for edit links;
   * unset with Payload. */
  notePath?: string;
  kind: string;
  title: string;
  creator: string | null;
  year: string | null;
  rating: number;
  url: string | null;
  /** Payload media id of the poster or cover. */
  image: string | null;
  icon: string | null;
  /** Plain text (the note's Markdown with the vault source). */
  comment: string | null;
  /** The vault note's body when it holds the comment, rendered as Markdown;
   * unset when the comment is plain text. */
  commentBody?: MarkdownBody;
  tmdbId: number | null;
  categories: string[];
  favoriteEpisodes: Array<{ number: string | null; title: string }>;
}

/** Every fave not hidden, in their dragged order. */
export function getFaves(): Promise<Fave[]> {
  return isVault() ? vaultFaves() : payloadFaves();
}

const payloadFaves = cachedLoader("faves", async () =>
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
    creator: doc.creator ?? null,
    year: doc.year ?? null,
    rating: Math.min(5, Math.max(0, Number(doc.rating) || 0)),
    url: doc.url ?? null,
    image: relationId(doc.image),
    icon: doc.icon ?? null,
    comment: doc.comment ?? null,
    tmdbId: doc.tmdbId ?? null,
    categories: strings(doc.categories),
    favoriteEpisodes: (doc.favoriteEpisodes ?? []).map((episode) => ({
      number: episode.number?.trim() || null,
      title: episode.title?.trim() ?? "",
    })),
  })),
);
