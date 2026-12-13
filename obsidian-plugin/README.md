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

Writes `obsidian-plugin/dist/main.js`, `manifest.json` and `styles.css`.
Copy those three files to `<vault>/.obsidian/plugins/rgo-site/` and turn
the plugin on under Community plugins. `bun run plugin:check` typechecks
and runs the unit tests (also part of the root `verify`).

## What it does

In Live Preview and Reading view, for notes under `site/`:

- **Galleries** (`> [!gallery]`, `|row`, lone `![[pic.png|large]] caption`
  lines) are drawn as the site's grid or sideways row, captions, sizes
  and YouTube thumbnails included. A video plays in place. In Live
  Preview a toolbar switches wrap/row and sets the label; each tile can
  take a caption, cycle its size, move or be removed. Drop pictures on a
  gallery, or use its add button, to save them in `site/assets/`, list
  them in `media.json` (next free id) and add them as tiles. Lines the
  site would skip show as red tiles with the reason. "Edit Markdown" (or
  moving the cursor into it) shows the source.
- **Inline logos** (`![[file.png|logo]]`) at text height, with the
  `contrast` tone classes and the `darkVariant` from `media.json` in
  Obsidian's dark theme.
- **`{age}`** counts on, as on the home page.
- **Hover scenes**: a link titled `scene:<name>` shows the scene's name
  after it (struck through if the site does not know it).
- **`html-embed`** blocks are a card describing the HTML; it is never
  run. "Preview on site" opens the note's page.

Typing `:` and part of a name (after a space or at the start of a line)
suggests logos from `media.json` with their icons. Pasting or dropping
pictures into a site note saves them to `site/assets/` the same way.

Commands: Insert gallery, Insert logo, Wrap selection in kbd, Insert age,
New post / fave / use / CV entry (a draft in the right folder with
frontmatter that passes its schema), Toggle publish, Open on site, Check
site note.

The status bar shows whether the open note is published, a draft or not
served, and a click lists the problems. After a save that leaves a
`publish: true` note invalid, a notice says the site will skip it.

The plugin has no Node or Electron imports, so it loads on mobile too.
