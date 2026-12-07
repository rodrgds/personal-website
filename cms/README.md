# Payload CMS

The site's CMS (Payload 3, Next, SQLite, Lexical rich text), live at
`https://cms.rgo.pt/admin` (Tailnet only). It holds the content collections
(posts, pages, CV entries, CV skills, uses, faves, socials, the homepage,
media) and, in the `Synced` group, the tables the sync jobs and the health
webhook fill (`src/collections/synced.ts`). The site reads it over REST as
the `site@rgo.pt` user with an API key; content changes ping the site's
`/api/refresh` (`src/refresh.ts`).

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

Schema changes: edit the collections, then `bun run generate:types`
(`bun run generate:importmap` when a field adds admin components) and
`bun run migrate:create <name>`. Commit `src/migrations/`; production runs
pending migrations on start. Dev push mode marks a database as pushed, so
never point dev at a production copy.

## Importing from Directus

`bun run import:directus` copied the content from Directus at the switch
(Dec 2026) and can copy it again. It reads Directus with GET requests only
(`DIRECTUS_INTERNAL_URL` or `DIRECTUS_URL`, and `DIRECTUS_ACCESS_TOKEN`,
from the environment or the repo's `.env`). `IMPORT` picks the parts:

- `content` empties the content collections and media and copies them
  again, so it also needs `REPLACE_CONTENT=yes`. Ids change.
- `synced` adds the synced rows Payload lacks, by id, and never changes or
  deletes one, so it can run again to catch up.

Markdown becomes Lexical (`scripts/markdown.ts`): picture and YouTube
paragraphs become Gallery blocks (one picture alone becomes an image, with
its size and caption), inline logos become Logo blocks, `<kbd>` becomes a
Key block, `<div style="font-family">` becomes a Font sample, and fences
become Code blocks. Other raw HTML stays as text. Picture alt text moves to
the media item. Writes skip the site refresh. Stop `bun run dev` while it
runs, since SQLite allows one writer.

The admin wears the site's look (`src/app/(payload)/custom.scss`): Flexoki
paper and ink, the orange accent, Geist and Geist Serif from `public/fonts`.

Editor blocks live in `src/blocks.ts`: Code, Gallery, Collapsible
(`<details>`), Font sample and Math, plus inline Logo and Key. The dashboard
(`src/components/dashboard/`) has shortcuts, counts with drafts and hidden
rows, and recent edits; the Uses list opens with the whole tree above the
table (`src/components/UsesTree.tsx`). Upload columns show the picture
(`ThumbCell`), checkbox columns a mark (`CheckCell`).
