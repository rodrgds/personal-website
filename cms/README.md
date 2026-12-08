# Payload CMS

The site's CMS (Payload 3, Next, SQLite, Lexical rich text), live at
`https://cms.rgo.pt/admin` (Tailnet only). It holds the content collections
(posts, CV entries, CV skills, uses, faves, socials, the homepage, media) and, in the `Synced` group, the tables the sync jobs and the health
webhook fill (`src/collections/synced.ts`). The site reads it over REST as
the `site@rgo.pt` user with an API key; content changes ping the site's
`/api/refresh` (`src/refresh.ts`).

Users have a role (`src/access.ts`): `admin` does everything, `site` reads
everything and writes only the synced collections. Content collections and
the homepage go through `contentCollection()` (`src/content.ts`), so they
share admin-only writes, trash, slugs (`slugField()`, locked once set),
version history and the site refresh. Posts, CV entries and the homepage
are drafts with autosave every 2s and a live preview beside the form; the
preview opens the real page on rgo.pt with a signed `?preview=` token
(`src/site.ts`, shared with the site). Set `SITE_URL=http://localhost:4321`
in `.env` to preview against a local site.

```sh
cd cms
cp .env.example .env   # then set PAYLOAD_SECRET
bun install
bun run dev            # http://localhost:3100/admin
```

In dev the first start creates `cms.db` and a `dev@example.com` / `dev`
user, and the admin logs in as it. Uploads go to `media/` (`MEDIA_DIR` in
production). Production also creates the admin from `ADMIN_EMAIL` and
`ADMIN_PASSWORD` and the site user from `SITE_API_KEY` when they are
missing.

Schema changes: edit the collections, then `bun run generate:types` (the
site imports `src/payload-types.ts` too, so check it with `bun run
typecheck` at the repo root)
(`bun run generate:importmap` when a field adds admin components) and
`bun run migrate:create <name>`. Commit `src/migrations/`; production runs
pending migrations on start. Dev push mode marks a database as pushed, so
never point dev at a production copy.

The admin wears the site's look (`src/app/(payload)/custom.scss`): Flexoki
paper and ink, the orange accent, Geist and Geist Serif from `public/fonts`.

Editor blocks live in `src/blocks.ts`: Code, Gallery (rows that wrap, or
one scrolling row), Collapsible
(`<details>`), Custom HTML (put in the page as written, scripts included:
demos, widgets, embeds) and Math, plus inline Logo, Key and Age (the live
age the home bio shows). A link can play a hover animation instead of its preview
("Hover animation" in the link drawer; scenes are listed in `src/scenes.ts`). The site renders each in `src/lib/cms/richtext.ts`; a new block
needs a case there. The dashboard
(`src/components/dashboard/`) has shortcuts, the posts with drafts first,
counts and hidden rows, each sync source's health, and recent edits; the Uses list opens with the whole tree above the
table (`src/components/UsesTree.tsx`). Upload columns show the picture
(`ThumbCell`), checkbox columns a mark (`CheckCell`), and a click anywhere on
a list row opens it. Gallery items are a grid of picture tiles
(`GalleryItemLabel`); a click opens one's fields.
