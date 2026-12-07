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
content row. Markdown becomes Lexical: logos written inline become Logo
blocks, other images become uploads, fences become Code blocks. Raw HTML in
Markdown stays as text. Each run empties the local copy first; stop
`bun run dev` while it runs, since SQLite allows one writer.

The admin wears the site's look (`src/app/(payload)/custom.scss`): Flexoki
paper and ink, the orange accent, Geist and Geist Serif from `public/fonts`.

After changing collections, run `bun run generate:types`, and
`bun run generate:importmap` when a field adds admin components.
