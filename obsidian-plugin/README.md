# rgo.pt site (Obsidian plugin)

Makes the notes under `site/` in the vault look and behave like rgo.pt
while you write them, following the format in
[`docs/vault-content.md`](../docs/vault-content.md). It draws with the
site's own parser and renderer (`src/lib/vault/conventions.ts`,
`markdown.ts`) and checks frontmatter with the site's zod schemas
(`src/lib/vault/schemas.ts`), so what you see is what the site serves.
Notes outside `site/` are untouched.

## Build

```bash
bun run plugin:build        # from the repo root
```

Writes `obsidian-plugin/dist/main.js`, `manifest.json` and `styles.css`,
and `dist/snippets/rgo.css`: the site's look (`snippet/rgo.css`, with Geist
Serif inlined) over the Minimal theme with its Flexoki colors.
`bun run plugin:install` copies them into `~/2ndbrain/.obsidian/`
(`plugins/rgo-site/` and `snippets/rgo.css`). `bun run plugin:check` typechecks
and runs the unit tests (also part of the root `verify`).

## What it does

In Live Preview and Reading view, for notes under `site/`:

- **Galleries** (`> [!gallery]`, `|row`, lone `![[pic.png|large]] caption`
  lines) are drawn as the site's grid or sideways row, captions, sizes
  and YouTube thumbnails included. A video plays in place. In Live
  Preview a toolbar switches wrap/row and sets the label; each tile can
  take a caption, cycle its size, move or be removed. Its add button
  offers an existing image (a searchable picker with thumbnails) or new
  files; new files, and pictures dropped on a gallery, are named, saved in
  `site/assets/`, listed in `media.json` (next free id) and added as tiles. Lines the
  site would skip show as red tiles with the reason. "Edit Markdown" (or
  moving the cursor into it) shows the source.
- **Inline logos** (`![[file.png|logo]]`) at text height, with the
  `contrast` tone classes and the `darkVariant` from `media.json` in
  Obsidian's dark theme.
- **`{age}`** counts on, as on the home page, while a counter is on screen.
- **Hover scenes**: a link titled `scene:<name>` shows the scene's name
  after it (struck through if the site does not know it).
- **`html-embed`** blocks are a card describing the HTML; it is never
  run. "Preview on site" opens the note's page.

- **Live preview**: an eye button in a site note's header (or the command
  "Open live preview") opens a pane in the right sidebar that shows the
  note's page as the site would render it, following the note you are in.
  Each change (300 ms after you stop typing, unsaved text included) and each
  change of `site/assets/media.json` is sent to the preview server on the
  tailnet (`POST /_preview`, `src/preview.ts`); one request runs at a time
  and only the latest change is sent next. The previous render stays until
  the new one arrives, with its scroll position. The header line of the
  pane shows the page path (click to open it on rgo.pt) and the state:
  "Updating…", "Can't reach the preview server (Tailscale)" after 8
  seconds or a network error, or the refusal status. The page runs in an
  iframe with `sandbox="allow-scripts allow-popups"` (never
  `allow-same-origin`), so it cannot reach Obsidian; its links open outside
  and its relative files load from rgo.pt. Pictures that are in
  `site/assets/` but not on the public site yet (`/media/<id>` is looked up
  in `media.json`) are read from the vault and sent into the page, up to 15
  MB each.

Typing `:` and part of a name (after a space or at the start of a line)
suggests logos from `media.json` with their icons. Pasting or dropping
pictures into a site note asks for a name first (prefilled from the file
name, empty for a screenshot; `-2`, `-3` on a clash) so logos stay easy to
find, then saves them to `site/assets/` the same way. Outside `site/`,
Obsidian's own handling applies.

Commands: Insert gallery, Insert logo, Wrap selection in kbd, Insert age,
New post / fave / use / CV entry (a draft in the right folder with
frontmatter that passes its schema), Publish this note, Unpublish this
note, Open this note on rgo.pt, Check site note. A note with a page on rgo.pt (a post or CV entry
with a slug, a fave, a use, a page, a CV skills line) also gets a globe
button in its header that opens the page; for a draft its tooltip says
the page will not show it until it is published.

Publishing is explicit. A draft or a note with unpublished changes has an
upload button in its header. Publish checks the note against its folder's
schema (and lists the problems if it fails), sets `published` to the local
date and time, and writes `<name>.published.json` beside the note with the
note's full text (`src/snapshot.ts`). The site serves that text, so edits
reach it only on the next Publish. Unpublish asks first, then deletes the
snapshot and the property. Renaming or moving a note moves its snapshot;
deleting a note deletes it. Only files in `site/` are touched. A note that
still has `publish: true` and no snapshot exports until
`scripts/vault-drafts-migrate.ts` runs.

One status bar item, a dot and a short label, combines the open note's
state on the site with Self-hosted LiveSync's (`src/status.ts`,
`src/livesync.ts`). Green: synced, and Published (the snapshot equals the note) if it is a site
note. Yellow: changes waiting to upload, a sync running, Draft (no
snapshot) or Changes not published. Red: the last sync failed, the device
is offline, or changes to a published note do not pass its schema (the site
keeps the snapshot). The tooltip says what each part means; on a site note a click
lists the problems. After a save that leaves a published note's
changes invalid, a notice says the site keeps the last published version. Turn off LiveSync's own
status bar and editor status in its settings so only this one shows.

LiveSync has no public API, so the plugin parses its runtime
(`app.plugins.plugins["obsidian-livesync"].core._services`, checked
against 1.0.54) with a zod schema: the replication status from
`replicator.replicationStatics` (subscribed to; polled every 2 seconds
until subscribed during the first 30, then every 15 and never while the
window is hidden, to resubscribe after a reload and notice errors LiveSync
records without a status change) and its queue counters. It cannot ask LiveSync what is left to
upload, so it counts the notes changed in this session since the last sync
started. If LiveSync is missing or its shape changes, the item shows the
site state only.

## Links from the website

The site's admin mode links into the vault with `obsidian://` URLs:

| link                                                                    | does                                                                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `obsidian://rgo-site?vault=2ndbrain&action=open&file=<vault path>`      | opens the note (`file` URL-encoded, e.g. `site%2Fposts%2Ffonts-i-use.md`); a new tab unless this tab is empty or shows it |
| `obsidian://rgo-site?vault=2ndbrain&action=new&collection=<collection>` | asks for the title (and kind, for `cv` and `faves`) and creates a draft from the templates, then opens it                 |

`collection` is `posts`, `faves`, `uses` or `cv` (the singular works too);
other collections have no template yet. A path without `.md` gets it.
Unknown notes, collections or paths with `..` show a notice. Obsidian
replaces a link's `action` with the handler name (`rgo-site`), so the
plugin reads the kind of link from `path` or `collection`; keep `action`
in links anyway (`src/links.ts`).

The plugin has no Node or Electron imports, so it loads on mobile too.
