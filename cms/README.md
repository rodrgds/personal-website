# Payload CMS (trial)

A local trial of Payload 3 as a replacement for Directus. It mirrors the
content collections in `src/lib/personal-data/schema.ts` (posts, pages, CV
entries, CV skills, uses, faves, socials, the homepage, media) with Lexical
rich text in place of Markdown. Nothing reads from it: the site still uses
Directus, and no content was copied over.

```sh
cd cms
cp .env.example .env   # then set PAYLOAD_SECRET
bun install
bun run dev            # http://localhost:3100/admin
```

The first start creates `cms.db` (SQLite) and a `dev@example.com` / `dev`
user, and the admin logs in as it while not in production. Uploads go to
`media/`. Delete both to start over.

After changing collections, run `bun run generate:types`, and
`bun run generate:importmap` when a field adds admin components.
