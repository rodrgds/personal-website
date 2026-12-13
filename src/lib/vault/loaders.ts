// The content loaders' vault side: the same records src/lib/cms/ builds
// from Payload, built from the snapshot's notes. src/lib/cms/ picks this
// side when CONTENT_SOURCE=vault.

import type { CVSkillGroup } from "../../cv/types";
import type { CVEntryRow } from "../cms/cv";
import type { Fave, Post, SocialAccount, UsesItem } from "../cms/content";
import { dayOf } from "../cms/values";
import { linkTarget } from "./schemas";
import { getSnapshot, mediaIdOf, type Note, type Snapshot } from "./store";

/** Payload's `updatedDay()`, repeated here to keep the import one way. */
function updatedDay(
  publishedAt: string,
  updated: string | null,
): string | null {
  if (!updated) return null;
  const day = updated.slice(0, 10);
  return day > publishedAt.slice(0, 10) ? day : null;
}

function byOrder<T extends { data: { order: number } }>(notes: T[]): T[] {
  return [...notes].sort((a, b) => a.data.order - b.data.order);
}

/** Note names to slugs, for link properties between notes. */
function slugsByName<T extends { slug: string }>(
  notes: Note<T>[],
): Map<string, string> {
  return new Map(notes.map((note) => [note.name, note.data.slug]));
}

/** Published posts, unlisted and future ones included, newest first. */
export async function vaultPosts(): Promise<Post[]> {
  const snapshot = await getSnapshot();
  return snapshot.posts
    .map((note): Post => {
      const { data } = note;
      const publishedAt = dayOf(data.publishedAt);
      return {
        id: data.slug,
        cmsId: data.payloadId ?? 0,
        notePath: note.path,
        status: data.unlisted ? "unlisted" : "published",
        title: data.title,
        description: data.description ?? "",
        publishedAt,
        updatedAt: updatedDay(publishedAt, data.updatedAt),
        tags: data.tags,
        coverImage: mediaIdOf(snapshot, data.cover, note.path),
        body: { markdown: note.body, path: note.path },
      };
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function vaultSocials(): Promise<SocialAccount[]> {
  const snapshot = await getSnapshot();
  return byOrder(snapshot.socials).map(({ data, path }) => ({
    id: data.slug,
    cmsId: data.payloadId ?? 0,
    notePath: path,
    label: data.label,
    handle: data.handle,
    url: data.url,
    logo: mediaIdOf(snapshot, data.logo, path),
    primary: data.primary,
  }));
}

export async function vaultUses(): Promise<UsesItem[]> {
  const snapshot = await getSnapshot();
  // Hidden items are kept until here, so a parent always resolves.
  const slugs = slugsByName(snapshot.uses);
  return byOrder(snapshot.uses)
    .filter(({ data }) => !data.hidden)
    .map(({ data, path }) => ({
      id: data.slug,
      cmsId: data.payloadId ?? 0,
      notePath: path,
      name: data.name,
      parent: data.parent ? (slugs.get(linkTarget(data.parent)) ?? null) : null,
      section: data.section,
      subsection: data.subsection,
      url: data.url,
      description: data.description,
      logo: mediaIdOf(snapshot, data.logo, path),
      referral: data.referral,
    }));
}

export async function vaultFaves(): Promise<Fave[]> {
  const snapshot = await getSnapshot();
  return byOrder(snapshot.faves)
    .filter(({ data }) => !data.hidden)
    .map(({ data, path, body }) => ({
      id: data.slug,
      cmsId: data.payloadId ?? 0,
      notePath: path,
      kind: data.kind,
      title: data.title,
      creator: data.creator,
      year: data.year,
      rating: Math.min(5, Math.max(0, Number(data.rating) || 0)),
      url: data.url,
      image: mediaIdOf(snapshot, data.image, path),
      icon: data.icon,
      // The body is the comment; notes from before kept it in `comment`.
      ...(body.trim()
        ? { comment: body.trim(), commentBody: { markdown: body, path } }
        : { comment: data.comment }),
      tmdbId: data.tmdbId ?? null,
      categories: data.categories,
      favoriteEpisodes: data.favoriteEpisodes,
    }));
}

/** Every published CV entry not hidden. */
export async function vaultCVEntryRows(): Promise<CVEntryRow[]> {
  const snapshot = await getSnapshot();
  const slugs = slugsByName(snapshot.cv);
  return snapshot.cv
    .filter(({ data }) => !data.hidden)
    .map((note): CVEntryRow => {
      const { data, path } = note;
      return {
        id: data.slug,
        cmsId: data.payloadId ?? 0,
        notePath: path,
        kind: data.kind,
        name: data.name,
        short: data.short,
        tagline: data.tagline,
        blurb: data.blurb,
        role: data.role,
        area: data.area,
        org: data.org,
        orgShort: data.orgShort,
        employmentType: data.employmentType,
        category: data.category,
        status: data.status,
        location: data.location,
        startDate: data.startDate,
        endDate: data.endDate ?? null,
        grade: data.grade,
        gradeNote: data.gradeNote,
        association: data.association,
        url: data.url,
        repo: data.repo,
        demoVideo: data.demoVideo,
        logo: mediaIdOf(snapshot, data.logo, path),
        logoSize: data.logoSize ?? null,
        image: mediaIdOf(snapshot, data.image, path),
        cover: mediaIdOf(snapshot, data.cover, path),
        featured: data.featured,
        tags: [
          ...data.skills,
          ...data.tags.filter((tag) => !data.skills.includes(tag)),
        ],
        bullets: data.bullets.filter((item) => item.trim()),
        activities: data.activities.filter((item) => item.trim()),
        related: data.related.flatMap(
          (link) => slugs.get(linkTarget(link)) ?? [],
        ),
        body: note.body.trim() ? { markdown: note.body, path } : null,
      };
    });
}

export async function vaultCVSkills(): Promise<CVSkillGroup[]> {
  const snapshot = await getSnapshot();
  return byOrder(snapshot.cvSkills)
    .map(({ data }) => ({
      label: data.label.trim(),
      items: data.items.filter((item) => item.trim()),
    }))
    .filter((group) => group.label && group.items.length > 0);
}

/** site/pages/home.md (title, photo, bio) and site/pages/about.md. */
export async function vaultHomepage(): Promise<{
  snapshot: Snapshot;
  title: string | null;
  image: string | null;
  bio: { markdown: string; path: string } | null;
  about: { markdown: string; path: string } | null;
}> {
  const snapshot = await getSnapshot();
  const home = snapshot.pages.get("home");
  const about = snapshot.pages.get("about");
  return {
    snapshot,
    title: home?.data.title ?? null,
    image: home ? mediaIdOf(snapshot, home.data.image, home.path) : null,
    bio: home ? { markdown: home.body, path: home.path } : null,
    about: about ? { markdown: about.body, path: about.path } : null,
  };
}
