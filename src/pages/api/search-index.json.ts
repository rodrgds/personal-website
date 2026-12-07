// GET /api/search-index.json: everything the command menu
// (src/lib/command-menu.ts) can find, built from the same loaders the pages
// use. The site is small, so one prebuilt list searched in the browser is
// faster than asking Payload (its `like` filter is a substring match per
// collection, with no ranking and a round trip for each).
import type { APIRoute } from "astro";

import { getCVRows } from "../../cv/list";
import { anchorOf } from "../../lib/anchor";
import { cachedLoader } from "../../lib/cms/cache";
import { getFaves, getPosts, getSocials, getUses } from "../../lib/cms/content";
import { getLogos } from "../../lib/cms/logos";
import { fileIdOf, mediaUrl } from "../../lib/cms/media";
import type { SearchEntry } from "../../lib/command-menu";

export const prerender = false;

const PAGES: SearchEntry[] = [
  {
    group: "Pages",
    title: "Home",
    subtitle: "Rodrigo Dias, and every post",
    keywords: "me index",
    url: "/",
  },
  {
    group: "Pages",
    title: "About",
    subtitle: "The longer bio",
    keywords: "me bio",
    url: "/#about",
  },
  {
    group: "Pages",
    title: "CV",
    subtitle: "Work, projects, education, awards and courses",
    keywords: "resume curriculum",
    url: "/cv",
  },
  {
    group: "Pages",
    title: "Uses",
    subtitle: "The apps, services and tools I use",
    keywords: "setup",
    url: "/uses",
  },
  {
    group: "Pages",
    title: "Faves",
    subtitle: "Movies, shows, podcasts, books and blogs I like",
    keywords: "favorites favourites",
    url: "/faves",
  },
  {
    group: "Pages",
    title: "Stats",
    subtitle: "Music, training, walking, sleep and code",
    keywords: "charts",
    url: "/stats",
  },
];

const ACTIONS: SearchEntry[] = [
  {
    group: "Links",
    title: "Email me",
    subtitle: "hey@rgo.pt",
    keywords: "mail contact",
    url: "mailto:hey@rgo.pt",
  },
  {
    group: "Links",
    title: "CV as PDF",
    subtitle: "Download the CV",
    keywords: "resume",
    url: "/cv.pdf",
  },
  {
    group: "Links",
    title: "Resume as PDF",
    subtitle: "The CV on one page",
    keywords: "cv",
    url: "/resume.pdf",
  },
  {
    group: "Links",
    title: "RSS feed",
    subtitle: "Every new post",
    keywords: "feed subscribe",
    url: "/rss.xml",
  },
];

const FAVE_KINDS = new Map([
  ["movies", "Movie"],
  ["shows", "Show"],
  ["podcasts", "Podcast"],
  ["books", "Book"],
  ["blogs", "Blog"],
  ["articles", "Article"],
  ["videos", "Video"],
]);

/** A text fragment link, so the page scrolls to the name and marks it. */
const buildIndex = cachedLoader("search-index", async () => {
  const [logos, cvRows, posts, socials, usesRows, faveRows] = await Promise.all(
    [getLogos(), getCVRows(), getPosts(), getSocials(), getUses(), getFaves()],
  );
  // Only files tagged as logos show, as in MediaLogo.astro.
  const logoOf = (value: string | null): Partial<SearchEntry> => {
    const id = fileIdOf(value);
    const logo = id ? logos.get(id) : undefined;
    if (!id || !logo) return {};
    return {
      logo: mediaUrl(id, { width: 64, format: "webp" }),
      logoDark: mediaUrl(logo.dark, { width: 64, format: "webp" }),
      logoClasses: logo.classes,
    };
  };
  const entries: SearchEntry[] = [...PAGES];
  for (const row of cvRows) {
    entries.push({
      group: "CV",
      title: row.title,
      subtitle: row.subtitle ?? undefined,
      meta: `${row.kind} ${row.startDate.slice(0, 4)}`,
      url: `/cv/${row.id}`,
      ...logoOf(row.logo),
    });
  }
  for (const post of posts) {
    entries.push({
      group: "Writing",
      title: post.title,
      subtitle: post.description || undefined,
      meta: post.publishedAt.slice(0, 4),
      keywords: post.tags.join(" ") || undefined,
      url: `/posts/${post.id}`,
    });
  }
  for (const item of usesRows) {
    entries.push({
      group: "Uses",
      title: item.name,
      subtitle: item.description ?? undefined,
      meta: item.subsection ?? item.section ?? undefined,
      keywords: item.section ?? undefined,
      url: `/uses#${anchorOf(item.name)}`,
      ...logoOf(item.logo),
    });
  }
  for (const fave of faveRows) {
    entries.push({
      group: "Faves",
      title: fave.title,
      subtitle:
        [fave.creator, fave.year].filter(Boolean).join(", ") || undefined,
      meta: FAVE_KINDS.get(fave.kind) ?? "Cool stuff",
      url: `/faves#${anchorOf(fave.title)}`,
    });
  }
  for (const social of socials) {
    entries.push({
      group: "Links",
      title: social.label,
      subtitle: social.handle || undefined,
      url: social.url,
      ...logoOf(social.logo),
    });
  }
  entries.push(...ACTIONS);
  return JSON.stringify(entries);
});

export const GET: APIRoute = async () =>
  new Response(await buildIndex(), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      // Content edits show within a minute, as on the pages.
      "cache-control": "public, max-age=60, stale-while-revalidate=86400",
    },
  });
