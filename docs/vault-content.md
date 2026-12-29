# Vault content format

The site can read its hand-written content (posts, CV, faves, uses,
socials, the home page) from Markdown notes exported from an Obsidian vault
instead of Payload. This page is the contract between three parts:

- the **vault** (Obsidian, synced with LiveSync), where Rodrigo writes;
- the **exporter** (a NAS job), which copies notes (their publish snapshots) into a
  snapshot directory on the VPS;
- the **site**, which reads that snapshot on each request
  (`CONTENT_SOURCE=vault`, `CONTENT_DIR=<snapshot root>`).

Synced data (scrobbles, health, commits, workouts, weather, watch history,
Bluesky thoughts) stays in Payload and is not part of this format.

The parser for everything below lives in one module,
`src/lib/vault/conventions.ts`, which depends only on the unified/micromark
packages, so an Obsidian plugin can import it as is. Frontmatter schemas
are in `src/lib/vault/schemas.ts`.

## Layout

```text
<snapshot root>/            CONTENT_DIR points here
  site/
    posts/<name>.md         one note per post
    cv/<name>.md            one note per CV entry
    cv-skills/<name>.md     one note per skills line on the CV PDF
    faves/<name>.md         one note per fave
    uses/<name>.md          one note per /uses item
    socials/<name>.md       one note per social account
    pages/home.md           the home page: title, photo, short bio
    pages/about.md          the long bio under "read more"
    pages/edu.canvas        the /edu map (JSON Canvas)
    assets/<file>           every picture, logo and cover
    assets/media.json       metadata for every file in assets/
    bases/<name>.base       the Bases dashboards (CV, Faves, Posts, Uses,
                            Website); never read or exported
```

A note's folder is the first folder under `site/`; deeper subfolders are
allowed (`site/cv/projects/ark.md` is a CV entry). Paths with a segment
starting with `.` are ignored. The migration names notes after their slug,
but the name is free: links use the note name, URLs use `slug`.

Note names must be unique across `posts/` and `cv/` (wikilinks resolve by
name). File names must be unique within `assets/`.

## Publishing

Publishing is explicit. The Obsidian plugin's Publish action writes a
snapshot of the note beside it: `site/<dir>/<name>.md` gets
`site/<dir>/<name>.published.json`:

```json
{
  "version": 1,
  "publishedAt": "2026-12-14T09:30:00.000Z",
  "text": "<the note's full text>"
}
```

The exporter reads a snapshot's `text` as the note, for as long as the note
exists. Editing the note changes nothing on the site until the next
Publish. A note with no snapshot is a draft: never served, linked or
searched. Deleting the note deletes its snapshot; renaming or moving it
moves the snapshot. Obsidian does not list `.json` files, and LiveSync syncs
them like any other file.

Publish also sets the note's `published` property to the local date and
time (`YYYY-MM-DDTHH:mm`), which Bases can filter on (set: published,
unset: draft). Unpublish deletes the snapshot and the property.

A note is published only if it is under `site/` in one of the folders above
and has a snapshot. The site fails closed: a published note whose
frontmatter does not parse, or does not match its folder's schema, is
skipped whole and logged as `[vault] <path>: skipped, <field>: <problem>`.
It is never partly rendered. A wikilink to a draft or missing note renders
as its text, without a link.

Until `scripts/vault-drafts-migrate.ts` has run on a vault, notes with
`publish: true` and no snapshot still export. The script turns each
`publish: true` into a `published` date plus a snapshot, removes other
`publish` values and updates the Bases dashboards; it is a dry run unless
given `--apply`, and should run with Obsidian open.

There are no previews of drafts with the vault source.

## Frontmatter

Flat properties with simple types, so Obsidian Bases can show and edit
them. Types: _text_, _number_, _boolean_, _list_ (of text), _date_
(`YYYY-MM-DD`), _month_ (`YYYY-MM`) and _link_ (a wikilink
string, `"[[name]]"`). Unset optional properties may be left out, empty or
`null`. Unknown properties are ignored.

Every published note has:

| property    | type   | notes                                                    |
| ----------- | ------ | -------------------------------------------------------- |
| `published` | text   | set by Publish (local `YYYY-MM-DDTHH:mm`); not read      |
| `slug`      | text   | the URL segment: letters, digits, `.`, `_`, `-`          |
| `payloadId` | number | optional; the Payload id it came from (admin edit links) |

`order` (number) sorts the folders that had a drag order in Payload
(`cv-skills`, `faves`, `uses`, `socials`): ascending, notes without one
last. `hidden: true` keeps a published note out of the pages but lets links
and `parent`/`related` properties still resolve to it.

### posts

| property      | type    | required | notes                                        |
| ------------- | ------- | -------- | -------------------------------------------- |
| `title`       | text    | yes      |                                              |
| `description` | text    |          |                                              |
| `publishedAt` | date    | yes      | a post dated ahead shows from that day (UTC) |
| `updatedAt`   | date    |          | shown as "updated" when after `publishedAt`  |
| `unlisted`    | boolean |          | reachable by URL, left out of lists and RSS  |
| `tags`        | list    |          |                                              |
| `cover`       | link    |          | a file in `assets/`                          |

The body is the post. URL: `/posts/<slug>`.

### cv

`kind` (required) is one of `experience`, `project`, `education`,
`certification`, `honor`; `name` (text) and `startDate` (month) are
required. Optional text: `short`, `tagline`, `blurb`, `role`, `area`,
`org`, `orgShort`, `employmentType`, `category`, `status`, `location`,
`grade`, `gradeNote`, `association`, `url`, `repo`, `demoVideo` (a YouTube
URL that leads the first gallery). `endDate` (month; unset while ongoing),
`logo`, `image`, `cover` (links to files), `logoSize` (number), `featured`,
`hidden` (booleans), `skills`, `bullets`, `activities` (lists), `related`
(list of links to other CV notes). The body is the entry page. URL:
`/cv/<slug>`.

`skills` are shown under the entry's page and counted in the database's
"Skills I use most". It is a plain list, not `tags`, because Obsidian
rejects tag values with spaces ("Project Management"). Notes from before
have `tags`; the site still reads it, after `skills`.

### cv-skills

`label` (text, required), `items` (list), `order`. One line of the CV
PDF's Skills section.

### faves

`kind` (text, required: `movies`, `shows`, `podcasts`, `books`, `blogs`,
`articles`, `videos`, `cool`), `title` (required), `creator`, `year` (text;
a bare number is accepted), `rating` (number 0 to 5), `url`, `image` (link),
`icon` (an emoji), `tmdbId` (number), `categories` (list),
`favoriteEpisodes` (list, below), `hidden`, `order`. The body is the
comment shown on the card, as Markdown; one paragraph is drawn inline.
Notes from before have a `comment` property (plain text), still read
when the body is empty.

`favoriteEpisodes` items are text: `"<number> | <title>"`, or just
`"<title>"` when an episode has no number. The separator is space, pipe,
space; the number is everything before the first one.

### uses

`name` (required), `parent` (link to another uses note: the tree),
`section`, `subsection` (set on top-level items; children take their
parent's), `url`, `description`, `logo` (link), `referral` (boolean),
`hidden`, `order`.

### socials

`label` (required), `handle` (required), `url` (required), `logo` (link),
`primary` (boolean: shown in the footer), `order`.

### pages

`pages/home.md`: `title` (the name on the home page), `image` (link to
the photo, also cut into the favicon); its body is the short bio.
`pages/about.md`: no properties; its body is the long bio
(also `/about`). A missing or draft page renders empty.

`pages/edu.canvas` is the map at `/edu`, a JSON Canvas made in Obsidian.
It has no publish snapshot: the exporter publishes every `.canvas` under
`site/` (outside `assets/`) as it is, with comments removed from its text
cards, so edits go live with the next export. Text cards use the Markdown
Obsidian shows (paragraphs, single line breaks, headings, nested lists,
quotes, callouts, `==highlight==`, links) and are drawn with Obsidian's
canvas typography, so they wrap as they do in the vault. Without it in the
snapshot, or if it does not parse, `/edu` serves the copy bundled with the
site (`src/edu/main.canvas`).

## Media: `site/assets/`

Files keep their `/media/<id>` URL through `assets/media.json`:

```json
{
  "version": 1,
  "files": [
    {
      "id": 12,
      "file": "augustalabs.png",
      "mimeType": "image/png",
      "alt": "",
      "contrast": null,
      "darkVariant": null,
      "folder": "Logos",
      "directusId": "0f6c…",
      "width": 256,
      "height": 256
    }
  ]
}
```

| field             | notes                                                                     |
| ----------------- | ------------------------------------------------------------------------- |
| `id`              | positive integer, unique; served at `/media/<id>` (`?width=`, `?format=`) |
| `file`            | the name in `assets/`, unique, no folders or `[ ] \| # ^`                 |
| `mimeType`        | as uploaded; SVGs are never resized                                       |
| `alt`             | alt text for pictures                                                     |
| `contrast`        | logos only: `white`, `black`, `monochrome` or null                        |
| `darkVariant`     | the `id` of the logo to show on dark pages                                |
| `folder`          | `Logos` makes it a logo (tone classes, dark variant); `Faves` covers      |
| `directusId`      | the old Directus UUID; `/media/<uuid>` answers 301 to `/media/<id>`       |
| `width`, `height` | optional                                                                  |

Notes refer to files by name (`![[augustalabs.png|logo]]`, `cover:
"[[photo.jpg]]"`); the site maps the name to its id. A new file needs an
entry with a new id (the exporter assigns the next free one and keeps
existing ids stable). An entry that does not match the schema is skipped
and logged. All of `assets/` is public once listed, whether or not a
published note uses it.

## Body conventions

Bodies are CommonMark with GFM tables, `~~strikethrough~~` and autolinks,
plus the conventions below. Each renders to exactly the HTML the Payload
(Lexical) renderer draws for the matching block, so pages look the same
from either source (`scripts/vault-parity.ts` checks this).

| write                                                         | renders as                                            |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| `**bold**`, `*italic*`, `` `code` ``                          | `<strong>`, `<em>`, `<code>`                          |
| `~~gone~~`                                                    | `<s>`                                                 |
| `<u>x</u>`, `<sub>x</sub>`, `<sup>x</sup>`, `<kbd>Ctrl</kbd>` | those tags; the only inline HTML allowed              |
| `{age}`                                                       | `<span id="age">20</span>`, counted on in the browser |
| `$x^2$`                                                       | text `$x^2$` for KaTeX in the browser                 |
| `$$ … $$` or a ` ```math ` block                              | a display formula; the page loads KaTeX               |
| ` ```lang ` fenced code                                       | `<pre><code class="language-lang">`                   |
| ` ```mermaid ` block                                          | `<figure class="diagram">` with the diagram as SVG    |
| ` ```html-embed ` block                                       | its content, as raw HTML (scripts run)                |

Any other raw HTML shows as text. Links go only to `http(s):`, `mailto:`,
site paths (`/…`) and `#fragments`; others render as their text.

### Links to posts and CV entries

`[[ark]]` or `[[ark|the Ark app]]` links to the published post or CV entry
whose **note name** is `ark`, at its page (`/cv/<slug>`). A Markdown link to
a note, `[the Ark app](ark.md)`, works the same and allows formatted text.
`#heading` parts are ignored. Unresolved links render as text and are
logged.

### Hover scenes

A link title `scene:<name>` plays that hover scene instead of the preview
card: `[cv](/cv/default.pdf "scene:cv-folder")` renders
`<a href="/cv/default.pdf" data-scene="cv-folder">`. Names come from
`cms/src/scenes.ts`; an unknown name is dropped. Other titles are dropped.

### Inline logos

`![[augustalabs.png|logo]]` draws the file as an inline logo
(`<img class="logo …">`, a `<picture>` with the dark variant from
`media.json` when it has one). A logo written right before a link, with no
space, stays on one line with it:
`![[augustalabs.png|logo]][augusta labs](https://augustalabs.ai)`.

### Pictures and galleries

A paragraph that is one line starting with an embed is a picture on its
own (a gallery of one); the rest of the line is its caption:

```markdown
![[diagram.png|large]] The pipeline, end to end
```

Sizes are `|large` and `|full`; no size is normal. A gallery is a callout:

```markdown
> [!gallery] Optional label
> ![[one.png]] caption one
> ![[two.png|large]]
> [Demo walkthrough](https://www.youtube.com/watch?v=xxxxxxxxxxx)
> ![[poster.jpg]] [Talk](https://youtu.be/xxxxxxxxxxx)
> <https://youtu.be/xxxxxxxxxxx>
```

Each line is one item: a picture embed with an optional caption, a
YouTube link (its text is the caption), or a picture embed followed by a
YouTube link (the picture is the video's poster). `> [!gallery|row]` is a
single row that scrolls sideways. Lines that are none of these are skipped
and logged. A trailing `:` on the label is dropped.

### Collapsible sections

A folded callout of any type is a `<details>` block; its title is the
summary and its content is rendered as usual:

```markdown
> [!note]- How it works
> Text, lists, pictures…
```

Unfolded callouts (`> [!tip]`) render as ordinary block quotes, header
line included.

### Escaping

`\[[` keeps a literal `[[`, `\{age}` a literal `{age}`, `\$` a literal
dollar. Inside gallery captions, labels and callout titles, escape
Markdown punctuation with `\`.

## Running it

```bash
# one-off migration from a copy of Payload's database and media folder
bun scripts/vault-migrate.ts --db cms.db --media media --out vault

# parity: every record and rich text document, both sources
bun scripts/vault-parity.ts --db cms.db --vault vault

# the site from the snapshot
CONTENT_SOURCE=vault CONTENT_DIR=$PWD/vault dev

# bring a vault to the current format in place (fave comments into bodies,
# CV tags into skills, dashboards into site/bases/); safe to run again
bun scripts/vault-restructure.ts ~/2ndbrain --dry-run
```

Run the restructure with Obsidian open on that vault. While Obsidian is
closed, a moved or deleted file only disappears from the disk, and
LiveSync restores it from its database on the next start; with Obsidian
open, LiveSync records the move as a deletion and the new file.

The snapshot is cached like the Payload loaders: a copy over a minute old
is served while a new one is read, and `POST /api/refresh` (Bearer
`SITE_REFRESH_SECRET`) after an export makes the next request read it.
If the snapshot cannot be read, the last good copy keeps serving.

## Admin mode

With the vault source, admin mode (`/admin`, src/lib/admin.ts) links into
rgo-app instead of Payload's admin:

- a note: `https://app.rgo.pt/?file=<path>`, the URL-encoded path from the
  vault root (`site%2Fposts%2Ffonts-i-use.md`). An entry opens in its form
  over its page. A list ("edit faves") opens that page, `?file=faves`;
- a new entry: `https://app.rgo.pt/?new=<folder>`, the folder under `site/`
  (`posts`, `cv`, `faves`, `uses`, `socials`).

On a Mac the same links become `rgo-app://open?…`, which the installed app
handles. `APP_URL` in src/config.ts is the web version, on Tailscale only.
The plugin still accepts its old `obsidian://rgo-site` links.

## Live preview

`POST /_preview` renders a draft note for the Obsidian plugin. It exists only
for requests carrying `X-Rgo-Preview: 1` (set by the tailnet-only listener;
the public vhost strips it); anything else gets the normal 404. The body is
`{"path": "site/posts/x.md", "text": "<note>", "media": "<media.json>" | null}`
(at most 2 MiB). The note replaces the snapshot's note at that path (or is
added), comments are stripped as the NAS does, and the note's page (`/posts/<slug>`,
`/cv/<slug>`, `/cv`, `/faves`, `/uses`, `/`) is rendered from that overlay for
this request only. The reply is that page with `X-Rgo-Preview-Path`, or 422
with the frontmatter issues.

The Obsidian plugin (`obsidian-plugin/src/preview.ts`, `preview-view.ts`)
is the client. Its eye button on a site note, or the command "Open live
preview", opens a right-sidebar pane that follows the open site note. On
each editor change (debounced 300 ms, unsaved text included) and each
change of `site/assets/media.json` it posts the note's path, its current
text and the current `media.json` text to
`http://rgo-vps.long-barometric.ts.net:4322/_preview` (tailnet only; the
Caddy listener sets `X-Rgo-Preview`, the plugin does not). One request is
in flight at a time, with an 8 second timeout; changes that arrive meanwhile
collapse into one request with the latest text. The page goes into an
`<iframe sandbox="allow-scripts allow-popups">` through `srcdoc`, without
`allow-same-origin`, after a `<base href="https://rgo.pt/" target="_blank">`
and a small script are added to its head. The script keeps the scroll
position across renders and reports pictures that fail to load. The plugin
maps such a URL (`/media/<id>`, with or without `?width=` and `?format=`)
through `media.json` to `site/assets/<file>`, reads it from the vault and
sends it into the page as a data URL (files over 15 MB are skipped), so
pictures that are not on the public site yet show. Messages from the
iframe are accepted only from its own window. The pane's header line shows
`X-Rgo-Preview-Path` (a click opens it on rgo.pt) and "Updating…", "Can't
reach the preview server (Tailscale)", or the 422 or 400 status. A 422 page
(the frontmatter issues) is shown; a 400 keeps the previous render.
