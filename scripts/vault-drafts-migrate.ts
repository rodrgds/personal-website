// Moves a vault from the `publish` property to publish snapshots
// (docs/vault-content.md, "Publishing"). Dry run by default.
//
//   bun scripts/vault-drafts-migrate.ts [vault dir, default ~/2ndbrain] [--apply]
//
// Run it with Obsidian open on the vault: LiveSync restores files that
// were changed while it is closed.
//
// - site/**/*.md with `publish: true`: the property becomes
//   `published: <file mtime, YYYY-MM-DDTHH:mm>` and the note's text is
//   written to site/<dir>/<name>.published.json;
// - any other `publish` value: the property is removed (a draft);
// - site/bases/*.base: `publish == true` reads `published`, `publish != true`
//   reads `!published`, and the `publish` column becomes `published`.
//
// The rest of each file stays as it was. A second run changes nothing.

import { existsSync } from "node:fs";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { parseArgs } from "node:util";

import {
  localStamp,
  serializeSnapshot,
  snapshotPath,
} from "../obsidian-plugin/src/snapshot";
import { migrateBase, migrateNote } from "./vault/drafts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { apply: { type: "boolean", default: false } },
});
const vault = positionals[0] ?? join(homedir(), "2ndbrain");
if (!existsSync(join(vault, "site"))) {
  console.error(
    "usage: bun scripts/vault-drafts-migrate.ts [vault dir with site/] [--apply]",
  );
  process.exit(2);
}
const apply = values.apply;

const changes: string[] = [];
let published = 0;
let drafts = 0;
let bases = 0;

async function write(path: string, text: string): Promise<void> {
  if (apply) await writeFile(join(vault, path), text);
}

const site = join(vault, "site");
const files = (await readdir(site, { recursive: true }))
  .map((file) => file.split(sep).join("/"))
  .filter((file) => !file.split("/").some((part) => part.startsWith(".")))
  .sort();

for (const file of files) {
  const path = `site/${file}`;
  if (file.startsWith("assets/")) continue;
  if (file.endsWith(".md")) {
    const source = await readFile(join(vault, path), "utf8");
    const mtime = (await stat(join(vault, path))).mtime;
    const migrated = migrateNote(source, localStamp(mtime));
    if (!migrated) continue;
    // Read the modification time first: writing changes it.
    await write(path, migrated.text);
    const snapshot = snapshotPath(path);
    if (migrated.publish && snapshot) {
      await write(snapshot, serializeSnapshot(migrated.text));
      published += 1;
      changes.push(`${path}: published ${localStamp(mtime)}, snapshot written`);
    } else {
      drafts += 1;
      changes.push(`${path}: publish removed (draft)`);
    }
  } else if (file.startsWith("bases/") && file.endsWith(".base")) {
    const source = await readFile(join(vault, path), "utf8");
    const migrated = migrateBase(source);
    if (migrated === source) continue;
    await write(path, migrated);
    bases += 1;
    changes.push(`${path}: publish -> published`);
  }
}

for (const change of changes) console.log(change);
console.log(
  `${changes.length} change${changes.length === 1 ? "" : "s"} (${published} published with a snapshot, ${drafts} drafts, ${bases} bases)${apply ? "" : ", dry run: nothing written, pass --apply to write"}`,
);
