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

The admin wears the site's look (`src/app/(payload)/custom.scss`): Flexoki
paper and ink, the orange accent, Geist and Geist Serif from `public/fonts`.

Editor blocks live in `src/blocks.ts`: Code, Gallery, Collapsible
(`<details>`) and Math, plus inline Logo and Key. The dashboard
(`src/components/dashboard/`) has shortcuts, the posts with drafts first,
counts and hidden rows, each sync source's health, and recent edits; the Uses list opens with the whole tree above the
table (`src/components/UsesTree.tsx`). Upload columns show the picture
(`ThumbCell`), checkbox columns a mark (`CheckCell`), and a click anywhere on
a list row opens it. Gallery items are a grid of picture tiles
(`GalleryItemLabel`); a click opens one's fields.
