// Brings a vault to the current note format (docs/vault-content.md), in
// place. Safe to run again: a vault already in the format is left as is.
//
//   bun scripts/vault-restructure.ts <vault dir> [--dry-run]
//
// Run it with Obsidian open on the vault: LiveSync restores files that
// disappeared while Obsidian was closed (see docs/vault-content.md).
//
// - faves: the `comment` property becomes the note's body;
// - cv: `tags` becomes `skills` (Obsidian rejects tags with spaces, like
//   "Project Management"); other folders' tags that Obsidian would reject
//   are listed, not changed;
// - the website's Bases dashboards move from bases/ to site/bases/, the
//   Website dashboard opens on a view that has rows, and views stop listing
//   the faves' `comment`.
//
// The site renders the same before and after: the loaders read both formats.

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { parseArgs } from "node:util";
import { isMap, isScalar, isSeq, parseDocument, type Document } from "yaml";

import { z } from "zod";

import { splitFrontmatter } from "../src/lib/vault/conventions";
import { issuesOf } from "../src/lib/vault/schemas";
import { plainTextAsMarkdown } from "./vault/plain-markdown";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "dry-run": { type: "boolean", default: false } },
});
const vault = positionals[0];
if (!vault || !existsSync(join(vault, "site"))) {
  console.error(
    "usage: bun scripts/vault-restructure.ts <vault dir with site/> [--dry-run]",
  );
  process.exit(2);
}
const dryRun = values["dry-run"];

/** The dashboards that only show site/ notes, moved into site/bases/. */
const WEBSITE_BASES = ["CV", "Faves", "Posts", "Uses", "Website"];

/** A tag Obsidian accepts: letters, digits, `_`, `-`, `/`, not all digits. */
const TAG = /^(?=.*[^\d/])[\p{L}\p{N}_/-]+$/u;

const changes: string[] = [];
const problems: string[] = [];

async function write(path: string, text: string): Promise<void> {
  if (!dryRun) await writeFile(join(vault!, path), text);
}

/** A note's frontmatter as a YAML document, its body, and how to write it
 * back with the rest of the frontmatter as it was. */
function parseNote(source: string) {
  const { yaml, body } = splitFrontmatter(source);
  const doc = parseDocument(yaml);
  return {
    doc,
    body,
    text: (newBody) =>
      `---\n${doc.toString({ lineWidth: 0 }).trimEnd()}\n---\n${newBody}`,
  };
}

/** Rename a key in place, so it keeps its position in the frontmatter. */
function renameKey(doc: Document, from: string, to: string): void {
  if (!isMap(doc.contents)) return;
  for (const pair of doc.contents.items) {
    if (isScalar(pair.key) && pair.key.value === from) pair.key.value = to;
  }
}

const strings = z
  .array(z.union([z.string(), z.number()]).transform(String))
  .nullish()
  .transform((value) => value ?? []);

/** The properties this script moves, as the site's schemas read them. */
const Fields = z.object({
  comment: z
    .string()
    .nullish()
    .transform((value) => value?.trim() ?? ""),
  tags: strings,
  skills: strings,
});

/** A note's properties this script moves, or undefined (and a problem
 * logged) when they are not what the site reads. */
function fieldsOf(path: string, doc: Document) {
  const result = Fields.safeParse(doc.toJS() ?? {});
  if (result.success) return result.data;
  problems.push(`${path}: ${issuesOf(result.error).join("; ")}, left as is`);
  return undefined;
}

async function fave(path: string, source: string): Promise<void> {
  const { doc, body, text } = parseNote(source);
  if (!doc.has("comment")) return;
  const fields = fieldsOf(path, doc);
  if (!fields) return;
  const plain = fields.comment;
  if (plain && body.trim()) {
    problems.push(`${path}: has both a comment and a body, left as is`);
    return;
  }
  const markdown = plain ? plainTextAsMarkdown(plain) : "";
  if (markdown === undefined) {
    problems.push(`${path}: comment does not survive as Markdown, left as is`);
    return;
  }
  doc.delete("comment");
  changes.push(
    plain
      ? `${path}: comment -> body${markdown === plain ? "" : " (escaped)"}`
      : `${path}: dropped an empty comment`,
  );
  await write(path, text(markdown ? `${markdown}\n` : body));
}

async function cvEntry(path: string, source: string): Promise<void> {
  const { doc, body, text } = parseNote(source);
  if (!doc.has("tags")) return;
  const fields = fieldsOf(path, doc);
  if (!fields) return;
  const { tags, skills } = fields;
  if (doc.has("skills")) {
    doc.set("skills", [...skills, ...tags.filter((t) => !skills.includes(t))]);
    doc.delete("tags");
  } else {
    renameKey(doc, "tags", "skills");
  }
  const invalid = tags.filter((tag) => !TAG.test(tag));
  changes.push(
    `${path}: tags -> skills (${tags.length}${invalid.length ? `, ${invalid.length} not valid as tags` : ""})`,
  );
  await write(path, text(body));
}

function reportTags(path: string, source: string): void {
  const fields = fieldsOf(path, parseDocument(splitFrontmatter(source).yaml));
  const invalid = (fields?.tags ?? []).filter((tag) => !TAG.test(tag));
  if (invalid.length) {
    problems.push(
      `${path}: tags Obsidian rejects, left as is: ${invalid.join(", ")}`,
    );
  }
}

async function notes(): Promise<void> {
  const site = join(vault!, "site");
  const files = (await readdir(site, { recursive: true }))
    .map((file) => file.split(sep).join("/"))
    .filter(
      (file) =>
        file.endsWith(".md") && !file.split("/").some((p) => p.startsWith(".")),
    )
    .sort();
  for (const file of files) {
    const path = `site/${file}`;
    const source = await readFile(join(site, file), "utf8");
    const folder = file.split("/")[0];
    if (folder === "faves") await fave(path, source);
    else if (folder === "cv") await cvEntry(path, source);
    else reportTags(path, source);
  }
}

/** The views of a .base file, or undefined when it has none. */
function views(doc: Document) {
  const value = doc.get("views");
  return isSeq(value) ? value : undefined;
}

/** Fixes to the dashboards; each returns what it changed. */
function fixBase(name: string, doc: Document): string[] {
  const fixed: string[] = [];
  const all = views(doc);
  if (!all) return fixed;
  // The Website dashboard opened on Drafts, empty while every note is
  // published: open on the recent edits, keep Drafts last.
  const first = all.items[0];
  if (
    name === "Website" &&
    isMap(first) &&
    first.get("name") === "Drafts" &&
    all.items.length > 1
  ) {
    all.items.push(all.items.shift()!);
    fixed.push("Drafts view moved last");
  }
  // A fave's comment is its body now, which Bases cannot show.
  for (const view of all.items) {
    if (!isMap(view)) continue;
    const order = view.get("order");
    if (!isSeq(order)) continue;
    const at = order.items.findIndex(
      (item) => isScalar(item) && item.value === "comment",
    );
    if (name === "Faves" && at >= 0) {
      order.items.splice(at, 1);
      fixed.push(`comment column dropped from "${String(view.get("name"))}"`);
    }
  }
  return fixed;
}

async function bases(): Promise<void> {
  const target = join(vault!, "site", "bases");
  for (const name of WEBSITE_BASES) {
    const from = `bases/${name}.base`;
    const to = `site/bases/${name}.base`;
    const fromExists = existsSync(join(vault!, from));
    const toExists = existsSync(join(vault!, to));
    if (fromExists && toExists) {
      problems.push(`${from}: ${to} exists too, left both as is`);
      continue;
    }
    if (!fromExists && !toExists) continue;
    const path = toExists ? to : from;
    const doc = parseDocument(await readFile(join(vault!, path), "utf8"));
    const fixed = fixBase(name, doc);
    if (fromExists) {
      changes.push(`${from} -> ${to}`);
      if (!dryRun) {
        await mkdir(target, { recursive: true });
        await rename(join(vault!, from), join(vault!, to));
      }
    }
    if (fixed.length) {
      changes.push(`${to}: ${fixed.join("; ")}`);
      await write(to, doc.toString({ lineWidth: 0 }));
    }
  }
}

await notes();
await bases();
for (const change of changes) console.log(change);
for (const problem of problems) console.warn(`! ${problem}`);
console.log(
  `${changes.length} change${changes.length === 1 ? "" : "s"}${dryRun ? " (dry run, nothing written)" : ""}, ${problems.length} left for you`,
);
