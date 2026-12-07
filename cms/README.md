# Payload CMS (trial)

A local trial of Payload 3 as a replacement for Directus. It mirrors the
content collections in `src/lib/personal-data/schema.ts` (posts, pages, CV
entries, CV skills, uses, faves, socials, the homepage, media) with Lexical
rich text in place of Markdown. Nothing reads from it: the site still uses
Directus.

```sh
cd cms
cp .env.example .env   # then set PAYLOAD_SECRET
bun install
bun run dev            # http://localhost:3100/admin
```

The first start creates `cms.db` (SQLite) and a `dev@example.com` / `dev`
user, and the admin logs in as it while not in production. Uploads go to
`media/`. Delete both to start over.

To fill it with a copy of the live content, run `bun run import:directus`.
It reads Directus with GET requests only, using `DIRECTUS_URL` and
`DIRECTUS_ACCESS_TOKEN` from the repo's `.env`, and copies every file and
content row. Markdown becomes Lexical (`scripts/markdown.ts`): picture and
YouTube paragraphs become Gallery blocks (one picture alone becomes an
image, with its size and caption), inline logos become Logo blocks, `<kbd>`
becomes a Key block, `<div style="font-family">` becomes a Font sample, and
fences become Code blocks. Other raw HTML stays as text. Each run empties the local copy first; stop
`bun run dev` while it runs, since SQLite allows one writer.

The admin wears the site's look (`src/app/(payload)/custom.scss`): Flexoki
paper and ink, the orange accent, Geist and Geist Serif from `public/fonts`.

Editor blocks live in `src/blocks.ts`: Code, Gallery, Collapsible
(`<details>`), Font sample and Math, plus inline Logo and Key. The dashboard
(`src/components/dashboard/`) has shortcuts, counts with drafts and hidden
rows, and recent edits; the Uses list opens with the whole tree above the
table (`src/components/UsesTree.tsx`). Upload columns show the picture
(`ThumbCell`), checkbox columns a mark (`CheckCell`).

After changing collections, run `bun run generate:types`, and
`bun run generate:importmap` when a field adds admin components.
