# AGENTS.md - Rodrigo Dias Personal Website (kraktoos)

## Project Overview

Astro 7 + Svelte 5 personal website with SSR. Production uses the standalone Node
adapter; Vercel builds select the Vercel adapter with `VERCEL=1`. Package manager:
**bun**. Node 22.

## Project state and memory

- The **Personal Website** Vikunja project is the authority for private/internal active work, priorities and execution state. Use Executor to create or update tasks. GitHub Issues remain only for public reports and contributor-facing discussion.
- Hindsight bank `rodrigo` is the authority for durable cross-agent site context, content decisions, constraints and project history. Recall with `project:personal-website` before substantial work. Retain only verified durable facts with `project:personal-website` and `source:<agent>`; never retain secrets, raw logs, temporary task state, completed-work reports or unverified claims.
- Code, content collections, build/deploy commands, public docs and hard engineering constraints remain versioned here. Do not create mutable context/ADR folders, local issue stores, task boards or agent-memory files.
- Verify recalled content facts against the source repositories and current collections before publishing them.

## Development Environment

```bash
direnv allow                    # Enter automatically when cd'ing into the repo
setup                           # Reconcile dependencies from the frozen lockfile
devenv shell -- setup           # Same operation without entering a shell
devenv shell -- verify          # Run a command directly from outside direnv
devenv shell -- dev-browser     # Stable local URL for browser QA
```

The shell pins official platform-specific Bun 1.3.3 builds, Node 22, and Typst.
Bun's cache, Typst packages, and `node_modules` persist beneath `/workspace`,
including across Hermes/NAS reboots. Frozen installs stage beside the checkout
and use Bun's `copyfile` backend because nested staging is detected as part of the
parent package and the Synology filesystem rejects the default hardlink path.
Dotenv files are parsed as data and are never sourced, evaluated, or copied into
the Nix store.

Available commands are `install`, `setup`, `dev`, `dev-browser`, `check`,
`typecheck`, `format`, `format-check`, `lint`, `build`, `verify`, and
`verify-full`. `install` and `setup` reconcile `node_modules` from `bun.lock`.
`dev-browser` serves `http://127.0.0.1:4321`, which is the stable
browser-automation endpoint. `verify` matches the universally available CI
gate; `verify-full` additionally runs the secret-dependent production build.

There is no test framework or code linter configured. Here, `lint` means the
existing formatting and Astro diagnostics; do not claim or add a fake test suite.
The CV PDFs (/cv.pdf, and the one-page /resume.pdf) render on request (src/cv/pdf.ts), so the server, not only the build, needs Typst and the fonts in src/cv/fonts.

## Default task workflow

- Start with `git status --short --branch`. Existing changes are user-owned;
  inspect around them and stage only the files that belong to the current task.
- Turn multi-part requests into a short surface checklist before editing. Track
  each requested route, component, content source, and verification result; do
  not report the whole request complete because one slice passed.
- Reuse the closest existing component, content entry, and layout before adding
  a parallel pattern. This matters especially for CV cards, galleries, tabs,
  generated avatars, and collapsible sections.
- For implementation requests, continue through the relevant static checks and
  browser QA. Commit, push, release, or deploy only when requested, but finish
  the full requested delivery flow instead of pausing after a local step.

## UI direction and browser QA

The site started as plain HTML (Dec 2026) and is now lightly styled, not
HTML-only: a 44rem column and a short global stylesheet in
`BaseHead.astro`. All text, headings included, is Geist Serif (the static
Regular file; it has one weight, so bold is synthesised, and the variable
file would block that). Headings keep that weight with slightly tight
tracking; no handwriting or display faces, they were too much. Colours are
tokens on `:root` from Flexoki (the old site's palette): `--bg` paper,
`--fg` ink, `--muted`, `--rule` and `--accent` (orange). Links are ink
with an orange underline and turn orange on hover; keep orange an accent,
not a fill.

Motion follows Emil Kowalski's rules (github.com/emilkowalski/skills):
`--ease-out`/`--ease-in-out` curves, UI transitions under 300ms, transform
and opacity only, hover effects behind `(hover: hover) and (pointer:
fine)`, and reduced motion keeps fades only. Animations must never get in
the way: nothing that plays on every page or on keyboard actions, and one
hover effect per thing (the home's post list opts out of previews).

The header is the same on every page: "me" (home), cv, uses, faves,
stats. The current page's link has an orange bar under it (`nav-current`)
that slides to the next page's link through the view transition. Pages
linked from the header keep their `h1` for screen readers only
(`.visually-hidden`), with no intro text; only the home shows its title.
Keep the home page simple, one narrow centred column a little way down:
the name, the photo and the few lines of the `homepage` global (its
bio can put inline Logo blocks before links), a
"read more" button (`src/lib/home.ts`) that opens the long bio (the
global's `about` field) under them (also `/#about` and `/about`), then every post after benji.org (year once on
the left, dd/mm on the right, other rows dim on hover, posts under 76 days
old circled "New"), about three of them in the first screen. A post's
title shares a view transition name with its page's `h1`, so it moves
there. Where you land on the home (`html.landing`: a new tab, another site or a
reload, not another page of the site), it rises in item by item, the bio
line by line (after benji.org), the writing and footer 300ms after the
intro, and the header links follow left to right at 1.6s. The same rule holds for every page's entrance. The footer shows the main accounts,
"more" for the rest, then rss and `ssh.pub`.

Admin mode is per browser: `/admin` turns it on in localStorage, and
`src/lib/admin.ts` then shows a bar of links to where the page is edited
(the `edit` prop of `BaseHead.astro`, `[label, path under /admin]` from
`editPath()`/`newPath()` in `src/lib/edit.ts`), a pencil on every element
with `data-edit` and a "+" on every element with
`data-edit-new="<collection>"`. Links open `CMS_ADMIN_URL`
(`https://cms.rgo.pt/admin`). Content types carry `cmsId` (the Payload id)
for these links; `id` stays the slug. Rows that are one block link take
`data-edit-gutter` so the pencil sits in the margin. Give new CMS content
those attributes. `src/middleware.ts` lets only `cms.rgo.pt` frame the site.

Pages cross-fade with native view transitions (`@view-transition`, no
client router), and same-site links prefetch on hover (speculation rules
in `BaseHead.astro`). CV entry pages have newer/older arrows at the sides
of the screen and the arrow keys (`src/lib/cv-flip.ts`); a click slides
the column (`entry`) in the direction of travel, set by the head script
on `pagereveal`, and a key press skips the transition. On /cv each entry
is a card (it opens its page here, not the company's site): the dates on
the right, other cards dim under a pointer, a hint above the list, and
featured titles get an orange underline (no stars or special cursors). Pictures inside
`[data-zoom]` (the long bio, posts, CV entries) open in a lightbox
(`src/lib/lightbox.ts`) sized from the picture's shape before the sharp
copy loads, with arrows and keys through the block's other pictures.
Links to other sites open in a new tab (`src/lib/external-links.ts`).

The other global scripts are analytics, the link previews
(`src/lib/peek.ts`) and the marks. Previews are a plain box under a
hovered or keyboard-focused link with the page's picture, title and
description. Site pages are read from their own meta tags (so a page's
`BaseHead` `image` and `description` are its preview), other sites
through `/api/link-preview`, which fetches public hosts only. Previews
load early: when the pointer comes within 100px of a link on screen,
three at a time, the hovered link first. A page with no picture can pass
`BaseHead` an `icon` (`preview-icon` meta, a logo with its logo classes)
to show beside the title; pictures that are a thin strip or sliver are
dropped. Opt a block out with `data-no-peek`. `src/lib/notes.ts` draws
Rough Notation marks on `data-note` elements (`underline` under "present"
on /cv, `circle` round a post's "New"), drawn in only the first time a
page is seen in a session; its `COLOURS` mirror `--accent`. Write pages as
semantic HTML with the browser's defaults; add CSS only for layout a page
cannot do without (the /stats charts are the exception).
Keep it useful: real content, real photos, no decoration for its own sake.
Show only counts that are true: a partial feed is not a total.

Command menu: Cmd+K, Ctrl+K, "/" outside a field, or the header's last
item, "search" (its `⌘K` hint shows only with a fine pointer), opens a
native `<dialog>` (`src/components/common/CommandMenu.astro`, behaviour and
the small scorer in `src/lib/command-menu.ts`). It searches one prebuilt
list, `/api/search-index.json`, built from the pages' own loaders (pages,
CV rows, published posts, /uses and /faves rows, socials, email, RSS and
the CV PDF) and fetched on first open or when the trigger is hovered or
focused; the CMS search was not used, it is a per-collection substring
filter with no ranking. Results are links: same-site ones open in the tab
with the usual view transition, /uses and /faves items through a text
fragment, other sites (and the PDF and feed) in a new tab. Give a new
page or collection an entry in that endpoint.

Start UI work with `dev-browser` and inspect the real rendered surface early.
Before calling a UI change complete, cover the relevant subset of:

- desktop and 390px/360px mobile widths;
- light and dark themes;
- visible alignment and control hitboxes, using computed bounding boxes when
  screenshots are ambiguous;
- document overflow plus any intended internal scroller;
- browser console errors and warnings;
- direct URL entry, reload, and hash deep links as well as SPA navigation;
- persistence and behavior after navigating away and back.

For multi-route requests, test every changed route rather than sampling one
shared component. When publishing UI work, repeat the important smoke checks on
`https://rgo.pt/` after the deploy succeeds.

## Content in Payload

Payload 3 (`cms/`, its own Next app, SQLite, at `cms.rgo.pt`, Tailnet only)
is the source of truth for site content: the `homepage` global, `posts`
(Lexical rich text, drafts, an `unlisted` switch),
`cv-entries` (one row per entry, `kind` experience/project/education/
certification/honor), `cv-skills`, `faves`, `uses` (tree via `parent`),
`socials` and `media`. It replaced Directus in Dec 2026 (Directus is gone from the VPS);
`cms/README.md` covers the admin and the editor blocks. Pages read it through
`src/lib/cms/` (REST with the site user's API key, `PAYLOAD_URL` and
`PAYLOAD_API_KEY`; one-minute cache that keeps the last good copy) and are
rendered per request, so an edit shows without a deploy. The site types
documents with the CMS's generated `cms/src/payload-types.ts` (imported
from `src/lib/cms/`; never redeclare a document shape), so a field change
shows up as a type error. Rich text renders straight from Lexical to HTML in
`src/lib/cms/richtext.ts`, one case per block in `cms/src/blocks.ts`
(galleries, logos, keys, code, math, collapsible, age and custom HTML), for every rich text field alike; read it with `depth=1` so links and picture alts resolve. A
new block needs its case there.

Access (`cms/src/access.ts`): users have a `role`. `admin` (Rodrigo) does
everything; `site` (the API key rgo.pt and the sync jobs use) reads
everything and writes only the synced collections, and cannot see users or
version history. Every content collection and the homepage are built with
`contentCollection()` (`cms/src/content.ts`): admin-only writes, trash
(deleted documents can be restored), slugs from `slugField()`, version
history, and the site refresh. Posts, CV entries and the homepage are
drafts with autosave and a live preview; the rest keep versions only.

Live preview: the CMS links each draft to its page with
`?preview=<token>`, an HMAC of the target and an expiry with
`SITE_REFRESH_SECRET` (`cms/src/site.ts`, shared by both apps). With a valid
token the page reads the latest draft uncached, sends `no-store` and
`noindex`, and `LivePreview.astro` reloads it after each autosave (keeping
the scroll). Only `cms.rgo.pt` may frame the site (`src/middleware.ts`;
local port 3100 in dev). Locally, set `SITE_URL=http://localhost:4321` in
`cms/.env` to preview against the dev site.

The CV PDF is compiled with Typst on
request and cached until its source changes, so the runtime needs Typst too.
Its fonts (Geist Serif and Geist, OFL, licence alongside)
are committed in `src/cv/fonts`; `src/cv/compiler.ts` passes that folder,
resolved from the working directory, with `--ignore-system-fonts`, so local
and production PDFs match. Production's Nix Typst (0.14) rejects variable
fonts: add static files only. The PDF route puts the home page photo
(`homepage.image`, a 400px JPEG via the media cache; the favicon,
`src/pages/favicon.png.ts`, is cut round from the same photo) next to the `.typ`; the
`.typ` download has no photo, and a profile can turn it off with
`photo: false`. Entry logos go next to it too (logo media as PNG; `white`
and `monochrome` ones turned black, as the site's CSS does).
`src/cv/profiles.ts` picks each PDF's entries and their order (strongest
first, not newest), and PDF-only bullets in `overrides`; a new entry shows
on a PDF only once listed there. /resume.pdf has no photo or logos, for
applicant tracking systems, and must stay one page. Check text order with
`pdftotext` after layout changes: an entry's head is one font size, since
poppler splits lines of different sizes into separate blocks and reorders
them.
`src/cv/data.ts` maps `cv-entries` rows back to the per-kind CV types. The PDF's Skills lines are the `cv-skills`
collection (a label and its items, in dragged order). The Typst template is
a `String.raw` string: write non-ASCII in it as Typst escapes (`\u{00B7}`),
since the build rewrites the characters as JavaScript escapes, which a raw
string prints as text.

A post's "updated" day is Payload's automatic `updatedAt` (`updatedDay()`),
shown when later than `publishedAt`; there is no hand-set updated field.
Edits show at once: the content collections and the homepage call
`cms/src/refresh.ts` after a change, which POSTs `/api/refresh` (Bearer
`SITE_REFRESH_SECRET`, debounced). That expires the content loaders
(`cachedLoader` in `src/lib/cms/cache.ts`): the next read waits for the
CMS; otherwise a copy over a minute old is served while a new one loads.
`uses`, `faves` and `cv-entries` have a `hidden` switch; the loaders leave
hidden rows out.

Schema changes go through migrations: edit the collections, run
`bun run generate:types` and `bun run migrate:create <name>` in `cms/`, and
commit `cms/src/migrations/`. Production runs pending migrations on start
(`prodMigrations`); never let dev push mode touch the production database.

- Images are `media` uploads, linked as `/media/<id>` (the numeric Payload
  id); `src/pages/media/[id].ts` proxies them (with `?width=`), so pages
  never link to the CMS host. An old Directus file UUID (`directusId` on the
  media item) gets a 301 to the numeric URL, so old links keep working.
  Rich text is escaped as it renders; links are limited to web, mail and
  site addresses. The one exception is the Custom HTML block, put in the
  page as written (scripts run), for demos and widgets the other blocks
  cannot draw; it is safe only because content writes are admin-only, so
  keep them that way. One-offs such as the fonts post's sections set in
  their own font are Custom HTML around ordinary rich text, not new blocks.
- Hover scenes are small animations a rich text link plays instead of its
  preview card (the home bio's cv link: a PDF dragged into a "worthy
  candidates" folder). The editor picks one per link under "Hover animation"
  in the link drawer, and the link renders with `data-scene`. A new scene is
  a name in `cms/src/scenes.ts`, a builder in `src/lib/scenes/<name>.ts`
  (CSS beside it, end state shown under reduced motion) and its line in
  `SCENES` in `src/lib/scenes.ts`; `float.ts` places it like a preview.
- Logos are media in the `Logos` folder (`logo` fields on `cv-entries`,
  `uses` and `socials`; `MediaLogo.astro` renders them, inline Logo blocks in
  rich text). The media item's contrast sets how it adapts: `white`
  (darkened on light pages), `black` (lightened on dark ones) or
  `monochrome`. A logo with a dark variant (a second transparent logo) needs
  no contrast: `MediaLogo` and the rich text renderer draw a `<picture>`
  that swaps to it under `prefers-color-scheme: dark`. In rich text a logo
  is an inline Logo block (an Upload is a picture on its own line). Fave
  covers, posters included, are media too, never outside links. Every
  `img.logo` fits a 1em square.
- The blog and CV MDX files, `src/assets/cv`, `src/data/about.md` and
  `uses.mdx` were migrated into the CMS (Dec 2026) and deleted, and the
  old terminal UI, 3D boot scene, home windows, `/activity` and `/20` were
  removed.
- Synced data: `contributions` (GitHub, LeetCode), `watch_history` (every
  WeTrakr play, `is_backfill` for days with more than 24) and `thoughts`
  (Bluesky). There are no stored daily totals; the stats copy's
  `daily_activity` view sums them.
- /stats is worked out from a SQLite copy built for it from the CMS by
  `src/lib/db/export.ts`. It is built once a week, just after the Monday cut (and at
  boot when there are no saved stats for the week), queried, and thrown
  away; the resulting rows are saved in the service's cache directory
  (`src/lib/disk-cache.ts`, `$CACHE_DIRECTORY` under systemd), named by the
  week and a hash of `STAT_GROUPS` and `PRESETS`, so a restart reads them
  back and editing a chart works them out again. Last week's serve while a
  new week's are worked out. There is no public database and no SQL
  explorer any more: never serve the copy or run visitors' queries. It
  reads at most four CMS collections at once; more in parallel made
  the big reads time out. Only the tables and columns in
  `src/lib/db/schema.ts` go into the copy. In the browser, /stats draws
  each chart only when it comes within a screen of view.
- `/stats` shows charts from the presets in `src/lib/db/client/presets.ts`: `STAT_GROUPS` in
  `src/lib/stats.ts` names each by label with a tile size on a six-track
  grid (`s` a third to `w` all) and a short `note` only where the title
  needs one; sections have no titles and chart captions are hidden.
  Tiles and charts stay plain HTML: square corners, a thin border, no
  tinted backgrounds, zebra rows or pills (legends are a colour square
  and a word); colour belongs only to the data.
  Charts on axes and treemaps stretch to fill their tile (`GROWS`), so
  pair each fixed-height chart (bars, tables, venns, calendars, the body
  map) with ones that stretch, or with others of its height. Put tiles
  one above the other with a `stack`, never a row span: in a stack only
  the stretching charts take the extra height, where spanned rows share
  it out and leave gaps. A bar list or table beside a taller fixed tile
  takes `fill`: the server sends 20 rows and the page shows as many as
  fit (8 bars or 7 rows on phones). Check 1440px, 1100px, 820px and 390px
  after changing it (`bunx playwright screenshot` with `--channel chrome
  --full-page`; the preview snapshot times out on it).
- The server runs the /stats presets and sends only result rows (tables
  7, bar lists 8), never the tables behind them. Synced data is cut at
  Monday 00:00 UTC and worked out once a week, with SQL `'now'` and the
  client clock set to the cut, so the page cannot show this week. No chart
  may let a visitor read one day's steps, sleep or other health numbers:
  never send a date beside a daily value (use weeks or months), no rolling
  averages, whole degrees and no dates where weather sits beside personal
  data. `hideDays()` sends calendars as shades 1 to 4, not numbers, and
  shuffles the rows of charts that draw in any order. The CMS keeps
  everything. Scatter dots are drawn on a canvas (`dotCanvas` in
  `render.ts`); a thousand SVG nodes lagged.
- `/cv` lists every entry under the year it started, newest first
  (`src/cv/list.ts`); entry pages link newer and older in that order.
  Projects show their `blurb` (a few words, set in the CMS) instead of
  "Personal project"; `featured` entries get an orange underline. A `hidden`
  entry is left out of the site and the stats, to pull one for a while
  without deleting it.
- `/cv` (`src/cv/list.ts`), `/uses` and `/faves` read the CMS through the
  loaders in `src/lib/cms/` (`getCVEntryRows`, `getUses`, `getFaves`), as
  do the entry pages and the command menu's search index.
- /faves sets its sections in up to three columns past the text column.
  Its hover preview is CSS only: each row's `.peek` (cover, stars, note)
  is clipped until the row is hovered or focused, and on touch screens
  the stars and note follow the title inline.
- Result tables (render.ts) show pictures for `/media/<id>` and image links, round
  fractions (the title keeps the full value) and keep the header in view.
  Only the results table, the calendar and the schema reach past the text
  column. Charts label themselves: an optional last word picks the labels
  (`LINE(x, y, years)`, `CALENDAR(date, n, months)`, `none` hides them);
  `SCATTER(x, y[, label])` adds a trend line. The calendar covers the whole
  range and opens scrolled to today. Add a preset in `presets.ts` for each
  new chart, and run every preset against the real data before
  shipping: each must give a result worth showing (a scatter needs a real
  correlation, a chart no empty or zero rows).
- Result tables: columns with a few repeated values (`kind`, `status`, found by
  `enumColumns()` in `hints.ts`) and JSON lists show as chips coloured by a
  hash of the word; charts colour their own categories in palette order.
  The palette is `COLOURS` in `hints.ts` (blue, orange, green, red, dark
  yellow, teal, slate, olive); keep pinks and purples out of it. `REFERENCES` columns, and JSON lists named in `LIST_LINKS`
  (`cv.related`), link to `#q=SELECT * FROM <table> WHERE id = ...`, and a
  one-row, wide result shows as a list of fields. Tables grow with the page
  and are paged, 25 rows at a time (`PAGINATE(n)` changes it); never give
  a result its own vertical scroller, the page keeps the only one. The
  page has no visible heading. Cells show dates as
  "30 Nov 2026, 21:35" (raw value in the title); SQL and charts use the raw
  text. `WIDTH(full|text)` sets how wide a result is: tables,
  calendars and timelines are full by default, other charts text width.
  `TREE(id, parent, label[, note[, link]])` nests rows (the "Uses tree"
  example makes sections into nodes with a CTE). Chart hovers show at once (`.db-tip`, from each mark's `data-tip`).
  Schema and syntax open from buttons beside Run. Tab accepts a
  selected completion.
- Charts beyond BAR/LINE/PIE live in `src/lib/db/client/charts.ts`:
  COLUMNS (grouped, stacked, percent), STREAM, RADIAL, BOX, TREEMAP,
  BUBBLES, WORDS, PROGRESS, VENN and CORRELATE (a grid of Pearson r
  between every pair of number columns), each with at least one preset.
  Category labels are spaced for the viewer's width so phones stay legible
  (`setChartWidth()` in `chart-kit.ts` sets that width to a /stats tile's).
- Data is cleaned where it is written, not in the export. The ListenBrainz
  sync (`src/lib/personal-data/music.ts`) stores only music (no esports
  matches, podcasts or vlogs the scrobblers logged; add new channels there)
  and one row per listen (a listen sent twice under different album names
  keeps the copy with the most song data, and one already stored is not
  added again). The health endpoint ids a sleep session by its start, so a
  second app logging the same night updates it. After cleaning existing
  rows, bump `DATA_VERSION` in `src/lib/stats.ts` so the saved stats are
  worked out again.
- Health Connect Webhook refuses a manual sync over about 25,000 records;
  heart rate at its coarsest (15 min) is ~96 a day, so backfill a year in
  ranges of about five months (Home, Manual Sync, Custom selection). The
  phone's Health Connect history starts on 26 Dec 2025. OHealth writes sleep sessions with no
  stages, so the stage columns stay empty, and its total calories cover
  only part of the day; keep both out of presets.
- `health_days.sleep_minutes` is built from `sleep_sessions` in the export:
  two sleep apps log the same nights, so duplicates are dropped and
  overlapping sessions count once.
- The footer shows `socials` marked `primary` (YouTube, LinkedIn, X,
  GitHub); the rest sit under "more".

### Vault content source (in progress)

Hand-written content is moving to Obsidian notes; synced data stays in
Payload. With `CONTENT_SOURCE=vault` and `CONTENT_DIR` (the snapshot
directory holding `site/`), the loaders in `src/lib/cms/` read the
snapshot through `src/lib/vault/` instead of Payload, keeping the same
exported functions, types and `/media/<id>` URLs; Payload stays the default
until that flag flips. `docs/vault-content.md` is the format (other agents
build the exporter and an Obsidian plugin against it): only notes under
`site/` with `publish: true` and valid frontmatter are served. Body
conventions are parsed in `src/lib/vault/conventions.ts` only (no Node or
Astro imports; the HTML builders there are shared with the Lexical
renderer), so a new rich text block needs its Markdown form there too.
The Obsidian plugin in `obsidian-plugin/` (a bun workspace,
`bun run plugin:build`) bundles `conventions.ts`, `markdown.ts` and
`schemas.ts` as they are, so keep them free of Node imports; `verify`
typechecks and tests it.
`scripts/vault-migrate.ts` converts a copy of Payload's database and
`scripts/vault-parity.ts` must report no differences after any change to
either renderer.

## CV and content workflow

CV entries, posts, faves and uses live in Payload (see above). `/cv` is the
project portfolio; the former `/projects` page redirects there. Each entry
has its own page, `src/pages/cv/[slug].astro`, and the CV PDFs are compiled
with Typst from the same data.

- Verify dates, technology claims, links, and project status from the actual
  source repo, its history, and its docs; do not infer them from memory or a
  repository name.
- Do not publish a repository link for a private project.
- After CV edits, check `/cv`, the affected entry pages and the PDFs.

## Pictures in rich text

Bodies of posts, CV entries and the long bio lay pictures out with the
Gallery block (`galleryBlock` in `src/lib/cms/richtext.ts`, styled in
`BaseHead.astro`):

- A gallery is one row of small thumbnails at a fixed height (132px, three
  16:10 shots to a row), each keeping its shape. Clicking one opens the
  lightbox, whose arrows step through that row only, so a row is a group.
- Its optional label is the row's muted line above it ("Screenshots",
  "Team"). Leave it out when a heading already names it.
- An item's size is `normal`, `large` (taller, for charts and diagrams) or
  `full` (column width, alone in its row); its caption sits under it.
- A video item is a YouTube link shown as a thumbnail with a play button
  (its poster, or YouTube's); a CV entry's `demoVideo` leads its first
  gallery the same way.
- A picture alone is an Upload node with the same size and caption.

## Personal data

- Activity data lives in the CMS's `Synced` collections
  (`cms/src/collections/synced.ts`, snake_case fields and their own text
  ids, so rows read back as they were written), filled by
  `bun run personal-data sync --source <name>` on the VPS (systemd timers in
  `~/.config/home/modules/hosting/sites/personal.nix`). The jobs write
  through `src/lib/personal-data/store.ts`: Directus-style filters
  (`_eq`, `_in`, `_null`...) become Payload `where`, and many rows go in one
  request through each collection's `/bulk` endpoint. `tv` is WeTrakr: every film and
  episode on the public profile by its latest play date, needing only the
  app key `WETRAKR_CLIENT_ID` (days with more than 24 plays are backfills).
  `thoughts` are Bluesky posts, synced from the public feed with no key.
  Music is ListenBrainz (`LISTENBRAINZ_USERNAME`, public API, no key);
  Last.fm's read API needs Pro since Dec 2026, so its history up to 30 Nov
  2026 was imported into ListenBrainz. Rows keep the Last.fm-era ID hash so
  the import and the old rows are one set. The scrobblers (Pano Scrobbler on
  Android, rescrobbled on Linux) submit to ListenBrainz.
  The ListenBrainz sync also fills `music_recordings` (public `songs`):
  genres (MusicBrainz genre tags of the song, album and artist, strongest
  first), a broad `genre_family` (`GENRE_FAMILIES` in `sync.ts`), length,
  release date, artist area and ListenBrainz-wide listeners. Last.fm-era ids
  MusicBrainz no longer has are found again by artist and title through
  `/metadata/lookup` (needs `LISTENBRAINZ_TOKEN`), 300 per run; existing
  scrobble fields are only ever filled, never replaced (`fillMany`).
  The WeTrakr sync fills `tmdb_titles` (public `titles`: TMDB genres,
  countries, language) and each play's `runtime_minutes` (episodes from
  their season) with `TMDB_API_KEY`. `weather` is Porto's daily weather from
  Open-Meteo (no key; the archive since 2019 on full runs, the last 14 days
  otherwise). The health endpoint keeps heart rate in 15-minute buckets
  (`heart_rate`, public with a Porto `local_time`) besides the daily summary.
  GitHub repos include the public repos of the organisations in
  `GITHUB_ORGS` (`sync.ts`), named `<org>/<repo>`; add new orgs there (the
  token has no read:org scope to find them).
- `/edu` is a standalone app in `public/edu/` with its own look (Bricolage
  Grotesque for its controls, warm paper palette, fonts self-hosted in
  `public/edu/fonts/`). Leave it out of site-wide restyles. Its map is the
  vault's `site/pages/edu.canvas`, served at `/edu/main.canvas` by
  `src/pages/edu/main.canvas.ts` from `CONTENT_DIR`, or the bundled
  `src/edu/main.canvas` when the snapshot has none. Rodrigo edits it in
  Obsidian, so cards are drawn as Obsidian's canvas draws them (Minimal with
  the `rgo` snippet): Geist Serif 16px, line height 1.65, 16px card padding
  and spacers, 28px block spacing, Obsidian's list indents and its colours.
  Text must wrap on the same words as in Obsidian, or it overflows or
  under-fills cards there. After changing the card CSS or the Markdown
  renderer in `webpage.js`, compare a few cards' line breaks with Obsidian
  (open the canvas in a popout window through CDP and read the DOM).

## Slide decks (`/slides`)

Decks are `src/content/slides/<slug>.mdx`; long decks import one MDX file per
part from `src/content/slides/<slug>/`. Author with the components exported by
`src/components/features/slides/index.ts`. The canvas, ink, speaker view
(`?speaker`) and script view (`?script`) live in `.../slides/runtime/`.

- Keep slides plain and typographic: a title and large text. No kicker labels
  above titles, footers, boxed or tinted cards, left borders or pills.
- Type must read on a phone: keep slide text at the CSS sizes and cut words
  instead of shrinking. Titles fit on one line. Prefer `<Flow>`, lists and
  `<MemoryStack>` over Mermaid flowcharts; keep `<Diagram>` for short sequence
  diagrams.
- After editing slides, check every slide at its last step for overflow,
  clipped code and wrapped titles, then look at rendered screenshots.
- `<Notes>` holds the full spoken script. Mark each click with `**[→]**`.
  The speaker view follows the current step, starting before the first click.
  In `redes/`, write one spoken paragraph per state in the chapter modules.
  `Curso.astro` supplies the markers. Keep the exercise prompt self-contained
  at step zero so that learners can try it before revealing the solution.
- Drawings stay in the viewer's browser (`localStorage`); nothing is saved
  server-side.
- Network decks (`rcom-lab2`) use `<Topo>` (a network in slide pixels whose
  packets travel by CSS animation; a numeric `at` shows a packet during that
  step only, except the last), `<Frame>` (headers in wire order, names like
  `tux73` resolved through `net/bench.ts`), `<HexDump>`, `<Ladder>` (message
  sequences), `<RouteLab>`, `<PasvLab>` and `<TcpChart>`. Shared drawings of
  a bench live beside the deck (`rcom-lab2/net.ts`).
- Teach before use: every term on a slide or in its notes is introduced on an
  earlier slide or where it first appears.

## Push-to-deploy maintenance

Pushes to `main` are deployed by `.github/workflows/ci.yml`. The workflow path-filters application and CI changes, warms/restores the Nix/Devenv environment, caches Bun dependencies, runs the portable formatting/typecheck gate, and then signs a request to `https://webhooks.rgo.pt/hooks/deploy-personal-website`. Production is a VPS source build rather than a Docker image: the NixOS deploy service fetches the verified revision, runs the secret-dependent Astro build with declarative Typst, atomically updates the served site, and verifies the public URL. The server-side source of truth is `~/.config/home/modules/hosting/sites/personal.nix` and `~/.config/home/modules/hosting/deployments/default.nix`.

The CMS deploys with the site: the VPS build rebuilds `cms/` only when its
git tree changed (stamp in `cms/.next/.built-tree`), and `personal-cms`
(Next on 127.0.0.1:3100, SQLite and uploads in `/var/lib/personal-cms`,
nightly backups in `/var/backup/personal-cms`) restarts after it. Its
secrets are sops templates in `~/.config/home`.

When adding build inputs, update the workflow `app` path filter and cache keys so changes cannot skip verification or reuse stale dependencies. Preserve the shared Nix-store, Devenv/Cachix, `.devenv` evaluation, Bun download/`node_modules`, and Typst package caches; never put production secrets in GitHub caches or the Nix store. Validate workflow edits with `actionlint`, and treat the deploy as complete only after the workflow hook succeeds and `https://rgo.pt/` serves the new revision.

Dependency notes: CI and the VPS build run the devenv Node 22, which lags
nixpkgs (22.22 in Nov 2026), and Astro refuses to start on a Node below its
engines range. Check `engines.node` of astro and its integrations before an
update (Astro 7.4.1, MDX 8.1.0 and the Svelte integration 9.1.0 are the last
on >=22.22.0). TypeScript stays on 6.x until `@astrojs/check` supports 7.
Markdown plugins go through `processor: unified({...})` from
`@astrojs/markdown-remark` (a direct dependency; MDX 8 needs it at ^7.3),
not the deprecated `markdown.rehypePlugins`. Read new server secrets at
runtime through `astro:env/server` (declared in `astro.config.mjs`), not
`import.meta.env`, which inlines them into the build.

If islands stop reacting in dev (state changes but the UI does not), Vite
probably re-optimised deps mid-session and loaded two Svelte copies: stop the
dev server, delete `node_modules/.vite` and restart. Add client deps reached
only through dynamic imports to `vite.optimizeDeps.include` in
`astro.config.mjs`.

The dev watcher must not follow `.devenv/`: it links into the Nix store
(170k+ files) and crawling it ran the dev server out of heap within minutes.
`vite.server.watch.ignored` in `astro.config.mjs` excludes it with build
output and tool caches; keep new symlinked tool folders out the same way.

The image-optimization tail of local and VPS builds can be quiet for several
minutes. If the process is alive and has no error, keep it attached rather than
restarting it or treating silence as a failure.

## Formatting and linting

- **oxlint** is the linter (`bun run lint`). It loads the vendored generic
  anti-slop plugin from `tools/oxlint/anti-slop/`; its rules reject untyped
  boundaries, unsafe dictionaries, and unjustified type assertions. Justify a
  deliberate assertion with a `SAFETY:` comment directly above it instead of
  suppressing rules.
- **oxfmt** formats JS/TS/JSON (config in `.oxfmtrc.json`).
- **Prettier** remains only for `.astro` files, which oxfmt cannot parse
  (plugin: `prettier-plugin-astro`, config in `.prettierrc`). The site sets
  `compressHTML: false`, so every whitespace run renders; `.prettierrc` sets
  `astroCompressHTML: "none"` to match. Without it, plugin 1.x assumes
  Astro's default and moves inline content onto its own lines, which showed
  as stray spaces inside links and before punctuation. `.svelte` and
  `.mdx` files are not formatted by any tool; keep their style consistent by
  hand.

```bash
bun run format        # oxfmt --write + prettier --write on .astro
verify                # oxlint + format-check + astro check
```

## Writing and product copy

- Avoid stock metaphors, similes, idioms, and figures of speech.
- Prefer short, familiar words when they keep the exact meaning. Cut every word
  or section that adds no meaning.
- Prefer active voice when it makes the actor and action clearer.
- Replace jargon, foreign phrases, and needless scientific or academic terms
  with everyday English.
- Break any of these rules when accuracy, natural phrasing, tone, legal meaning,
  accessibility, or readability requires it.
- Apply this standard in context. It is not a blind word-replacement rule. Keep
  code, commands, API fields, proper nouns, citations, quotes, legal wording, and
  exact technical terms intact unless they are themselves copy being improved.
- Finish every copy change with a line-by-line prose review.

## Architecture

```
src/
  components/
    common/                 # Head, header, footer, logos, page heading
    features/slides/        # Slide deck components and runtime
    tools/                  # /csfloat monitor
    ui/                     # Form controls the monitor uses
  content/slides/           # Slide decks (the only content collection)
  cv/                       # CV data, timeline and Typst/PDF generation
  layouts/                  # Default (MDX pages) and ToolLayout
  lib/cms/                  # CMS reads, cache, rich text and previews
  lib/db/                   # The weekly stats copy (export) and the chart client
  lib/stats.ts              # The /stats charts and their weekly cut
  lib/personal-data/        # CMS store client and sync jobs
  logos/                    # The few logos Logo.astro still shows
  pages/                    # Astro pages (.astro, .mdx) + API routes
  config.ts                 # Site-level constants (SITE_TITLE, SITE_DESCRIPTION)
```

## Code Style Guidelines

### TypeScript

- Strict mode enabled (`astro/tsconfigs/strict` + `strictNullChecks`)
- `allowJs: true` for mixed JS/TS files
- Use `interface` for object shapes, `type` for unions/aliases
- Prefer explicit return types on exported functions

### Svelte Components

**Svelte 5 runes** are used in newer components (`$state`, `$effect`):

```ts
let routines = $state<Routine[]>([]);
let loading = $state(true);
```

**Older components** still use Svelte 4 patterns (`export let`, `$:`, `on:click`):

```ts
export let variant: "primary" | "secondary" = "primary";
export { clazz as class };
```

When modifying existing components, **follow their existing pattern**. For new components, prefer Svelte 5 runes.

### Imports

- Use relative imports within `src/` (no path aliases configured)
- Group imports: external libraries first, then internal modules, then Svelte components
- Import types with `import type` when only used for type annotations

### Naming Conventions

- Components: PascalCase (`Button.svelte`, `SearchableSelect.svelte`)
- Files: kebab-case (`hevy-routines.svelte`, `lastfm-scrobbles.svelte`)
- Directories: kebab-case (`csfloat-monitor/`, `features/home/`)
- Variables/functions: camelCase
- Interfaces: PascalCase
- Constants: UPPER_SNAKE_CASE (e.g., `HARD_MIN_INTERVAL`, `SITE_TITLE`)

### Error Handling

- Server actions use Astro's `ActionError` with `code` and `message`
- Always check `response.ok` after fetch calls and throw `ActionError`
- Catch and re-throw with descriptive messages; preserve `instanceof Error` info
- Client components handle errors via reactive `$state` (e.g., `let error = $state<string | null>(null)`)

### CSS

- Global CSS is the short block in `BaseHead.astro`; there is no global
  stylesheet or theme variables. Use system colours (`CanvasText`,
  `GrayText`, `LinkText`) and `light-dark()` for anything a page adds.
- Scope page and component styles (`<style>` in the component).

### Astro Server Actions

- Define actions in `src/actions/index.ts` using `defineAction` with Zod validation
- Actions are called from Svelte components via `import { actions } from "astro:actions"`

### MCP Tools (Svelte)

When writing Svelte code:

1. Use `list-sections` FIRST to find relevant docs
2. Use `get-documentation` to fetch ALL relevant sections
3. Use `svelte-autofixer` on ALL Svelte code before sending to user — keep calling until clean
4. Offer a `playground-link` after completing standalone components (never if writing to project files)

If those MCP helpers are not exposed in the current session, say so once and
continue from the repository's established Svelte pattern plus `verify`; do not
spend the turn repeatedly searching for unavailable helper names.

### Global scripts and production hydration

`src/components/common/BaseHead.astro` holds the global CSS and the
analytics script; keep page behaviour in the page.

Do not place a `client:*` Astro/Svelte island inside content passed to another
hydrated island such as an expandable CV card. In production, Astro can emit
the nested island bootstrap inside an inert
`<template data-astro-template="...">`, breaking all hydration on a direct
load even when dev navigation works. Prefer server-rendered child markup with a
page-level delegated handler, or move the interactive island outside the
parent's slotted template. Reproduce hydration bugs against a production build
with direct `/cv` and `/cv#...` loads.
