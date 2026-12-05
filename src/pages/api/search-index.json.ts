// GET /api/search-index.json: everything the command menu
// (src/lib/command-menu.ts) can find, built from the same loaders the pages
// use. The site is small, so one prebuilt list searched in the browser is
// faster than asking Directus (its `?search=` is a substring filter per
// collection, with no ranking and a round trip for each).
import type { APIRoute } from "astro";

import { getCVRows } from "../../cv/list";
import { anchorOf } from "../../lib/anchor";
import { cachedLoader, getPosts, getSocials } from "../../lib/cms/content";
import { getLogos } from "../../lib/cms/logos";
import { fileIdOf, mediaUrl } from "../../lib/cms/media";
import type { SearchEntry } from "../../lib/command-menu";
import { queryPublicDatabase, textOf } from "../../lib/db/server";

export const prerender = false;

const USES_SQL = `SELECT section, subsection, name, url, description, logo_url
FROM uses
ORDER BY section, coalesce(parent, ''), sort`;

const FAVES_SQL = `SELECT kind, title, creator, year
FROM faves
ORDER BY kind, sort, title`;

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
    url: "/cv/default.pdf",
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
function textFragment(path: string, text: string): string {
  return `${path}#:~:text=${encodeURIComponent(text).replace(/-/g, "%2D")}`;
}

const buildIndex = cachedLoader("search-index", async () => {
  const [logos, cvRows, posts, socials, usesRows, faveRows] = await Promise.all(
    [
      getLogos(),
      getCVRows(),
      getPosts(),
      getSocials(),
      queryPublicDatabase(USES_SQL),
      queryPublicDatabase(FAVES_SQL),
    ],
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
  for (const row of usesRows) {
    const name = textOf(row.name) ?? "";
    entries.push({
      group: "Uses",
      title: name,
      subtitle: textOf(row.description) ?? undefined,
      meta: textOf(row.subsection) ?? textOf(row.section) ?? undefined,
      keywords: textOf(row.section) ?? undefined,
      url: `/uses#${anchorOf(name)}`,
      ...logoOf(textOf(row.logo_url)),
    });
  }
  for (const row of faveRows) {
    const title = textOf(row.title) ?? "";
    const kind = textOf(row.kind) ?? "";
    entries.push({
      group: "Faves",
      title,
      subtitle:
        [textOf(row.creator), textOf(row.year)].filter(Boolean).join(", ") ||
        undefined,
      meta: FAVE_KINDS.get(kind) ?? "Cool stuff",
      url: textFragment("/faves", title),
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
