// One-off: a copy of Payload's database and media folder as a vault
// snapshot (docs/vault-content.md), written to <out>/site.
//
//   bun scripts/vault-migrate.ts --db <cms.db> --media <media dir> --out <dir>
//
// Reads the copy only. <out>/site is replaced on each run.

import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { stringify } from "yaml";

import {
  lexicalToMarkdown,
  type SerializeContext,
} from "./vault/lexical-to-markdown";
import { stateOf } from "../src/lib/cms/richtext";
import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  type JsonObject,
  type JsonValue,
} from "../src/lib/json";
import { PayloadDb, type Doc } from "./vault/payload-db";
import { plainTextAsMarkdown } from "./vault/plain-markdown";

const { values } = parseArgs({
  options: {
    db: { type: "string" },
    media: { type: "string" },
    out: { type: "string" },
  },
});
if (!values.db || !values.media || !values.out) {
  console.error(
    "usage: bun scripts/vault-migrate.ts --db <cms.db> --media <dir> --out <dir>",
  );
  process.exit(2);
}

const db = new PayloadDb(resolve(values.db));
const out = resolve(values.out);
const site = join(out, "site");
const warnings: string[] = [];

/** A file name Obsidian can link to: no `[ ] | # ^` or folders. */
function vaultFileName(name: string): string {
  return name.replace(/[[\]|#^/\\]/g, "-");
}

const EXTENSIONS = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "font/woff2": ".woff2",
} satisfies Record<string, string>;

/** The vault name with an extension from the MIME type when it has none,
 * since the publisher and receiver only accept known extensions. */
function withExtension(
  name: string,
  mimeType: keyof typeof EXTENSIONS | (string & {}),
): string {
  if (/\.[A-Za-z0-9]+$/.test(name)) return name;
  const extension = Object.entries(EXTENSIONS).find(
    ([type]) => type === mimeType,
  )?.[1];
  if (!extension) throw new Error(`no extension for ${name} (${mimeType})`);
  return name + extension;
}

// Media: originals into site/assets, their metadata into media.json.
const media = db.docs("media");
const mediaNames = new Map<number, string>();
const taken = new Set<string>();
for (const doc of media) {
  let name = withExtension(
    vaultFileName(String(doc.filename)),
    String(doc.mimeType),
  );
  if (taken.has(name)) name = `${doc.id}-${name}`;
  taken.add(name);
  mediaNames.set(doc.id, name);
}

const noteNames = new Map<string, string>();
for (const collection of ["posts", "cv-entries"]) {
  for (const doc of db.docs(collection))
    noteNames.set(`${collection}:${doc.id}`, String(doc.slug));
}

function context(where: string): SerializeContext {
  return {
    mediaName: (id) => mediaNames.get(id),
    noteName: (collection, id) => noteNames.get(`${collection}:${id}`),
    warn: (message) => warnings.push(`${where}: ${message}`),
  };
}

function link(name: string | undefined): string | null {
  return name ? `[[${name}]]` : null;
}

function mediaLink(id: JsonValue | undefined): string | null {
  return isJsonNumber(id) ? link(mediaNames.get(id)) : null;
}

function texts(rows: JsonValue | undefined): string[] {
  return Array.isArray(rows)
    ? rows
        .filter(isJsonObject)
        .map((row) => (isJsonString(row.text) ? row.text : ""))
    : [];
}

/** Payload's `_status` as the publish rule: only published documents. */
function published(doc: Doc): boolean {
  return doc._status === undefined || doc._status === "published";
}

/** Frontmatter without unset fields, so notes stay short in Obsidian. */
function note(data: JsonObject, body = ""): string {
  const fields = Object.fromEntries(
    Object.entries(data).filter(
      ([, value]) =>
        value !== null &&
        value !== undefined &&
        !(Array.isArray(value) && value.length === 0),
    ),
  );
  const yaml = stringify(fields, { lineWidth: 0 });
  // No blank line after the frontmatter: Obsidian would show it as an
  // empty first line.
  return `---\n${yaml}---\n${body ? `${body.trimEnd()}\n` : ""}`;
}

const files = new Map<string, string>();
function put(path: string, text: string): void {
  if (files.has(path)) throw new Error(`two notes at ${path}`);
  files.set(path, text);
}

/** Drag order (`_order`) as 1, 2, 3, in the order db.docs() reads it. */
const position = (docs: Doc[]) =>
  new Map(docs.map((doc, index) => [doc.id, index + 1]));

for (const doc of db.docs("posts")) {
  put(
    `posts/${doc.slug}.md`,
    note(
      {
        publish: published(doc),
        slug: doc.slug,
        title: doc.title,
        description: doc.description,
        publishedAt: String(doc.publishedAt ?? "").slice(0, 10),
        updatedAt: doc.updatedAt ? String(doc.updatedAt).slice(0, 10) : null,
        unlisted: doc.unlisted === true ? true : null,
        tags: doc.tags,
        cover: mediaLink(doc.coverImage),
        payloadId: doc.id,
      },
      lexicalToMarkdown(stateOf(doc.body), context(`posts/${doc.slug}`)),
    ),
  );
}

const cvDocs = db.docs("cv-entries");
const cvSlugs = new Map(cvDocs.map((doc) => [doc.id, String(doc.slug)]));
for (const doc of cvDocs) {
  put(
    `cv/${doc.slug}.md`,
    note(
      {
        publish: published(doc),
        slug: doc.slug,
        kind: doc.kind,
        name: doc.name,
        short: doc.short,
        tagline: doc.tagline,
        blurb: doc.blurb,
        role: doc.role,
        area: doc.area,
        org: doc.org,
        orgShort: doc.orgShort,
        employmentType: doc.employmentType,
        category: doc.category,
        status: doc.status,
        location: doc.location,
        startDate: doc.startDate ? String(doc.startDate).slice(0, 7) : null,
        endDate: doc.endDate ? String(doc.endDate).slice(0, 7) : null,
        grade: doc.grade,
        gradeNote: doc.gradeNote,
        association: doc.association,
        url: doc.url,
        repo: doc.repo,
        demoVideo: doc.demoVideo,
        logo: mediaLink(doc.logo),
        logoSize: doc.logoSize,
        image: mediaLink(doc.image),
        cover: mediaLink(doc.cover),
        featured: doc.featured === true ? true : null,
        hidden: doc.hidden === true ? true : null,
        skills: doc.tags,
        bullets: texts(doc.bullets),
        activities: texts(doc.activities),
        related: (Array.isArray(doc.related)
          ? doc.related.filter(isJsonNumber)
          : []
        ).flatMap((id) => link(cvSlugs.get(id)) ?? []),
        payloadId: doc.id,
      },
      lexicalToMarkdown(stateOf(doc.body), context(`cv/${doc.slug}`)),
    ),
  );
}

const skills = db.docs("cv-skills");
const skillOrder = position(skills);
for (const doc of skills) {
  put(
    `cv-skills/${doc.slug}.md`,
    note({
      publish: true,
      slug: doc.slug,
      label: doc.label,
      items: texts(doc.items),
      order: skillOrder.get(doc.id),
      payloadId: doc.id,
    }),
  );
}

const faves = db.docs("faves");
const faveOrder = position(faves);
for (const doc of faves) {
  // The comment is the body, as Markdown that draws the same text; one
  // that cannot be written so stays a property.
  const comment = isJsonString(doc.comment) ? doc.comment.trim() : "";
  const body = comment ? plainTextAsMarkdown(comment) : "";
  put(
    `faves/${doc.slug}.md`,
    note(
      {
        publish: true,
        slug: doc.slug,
        kind: doc.kind,
        title: doc.title,
        creator: doc.creator,
        year: doc.year,
        rating: doc.rating,
        url: doc.url,
        image: mediaLink(doc.image),
        icon: doc.icon,
        comment: body === undefined ? comment : null,
        tmdbId: doc.tmdbId,
        categories: doc.categories,
        favoriteEpisodes: (Array.isArray(doc.favoriteEpisodes)
          ? doc.favoriteEpisodes.filter(isJsonObject)
          : []
        ).map((episode) =>
          isJsonString(episode.number) && episode.number
            ? `${episode.number} | ${String(episode.title ?? "")}`
            : String(episode.title ?? ""),
        ),
        hidden: doc.hidden === true ? true : null,
        order: faveOrder.get(doc.id),
        payloadId: doc.id,
      },
      body ?? "",
    ),
  );
}

const uses = db.docs("uses");
const useSlugs = new Map(uses.map((doc) => [doc.id, String(doc.slug)]));
const useOrder = position(uses);
for (const doc of uses) {
  put(
    `uses/${doc.slug}.md`,
    note({
      publish: true,
      slug: doc.slug,
      name: doc.name,
      parent: isJsonNumber(doc.parent) ? link(useSlugs.get(doc.parent)) : null,
      section: doc.section,
      subsection: doc.subsection,
      url: doc.url,
      description: doc.description,
      logo: mediaLink(doc.logo),
      referral: doc.referral === true ? true : null,
      hidden: doc.hidden === true ? true : null,
      order: useOrder.get(doc.id),
      payloadId: doc.id,
    }),
  );
}

const socials = db.docs("socials");
const socialOrder = position(socials);
for (const doc of socials) {
  put(
    `socials/${doc.slug}.md`,
    note({
      publish: true,
      slug: doc.slug,
      label: doc.label,
      handle: doc.handle,
      url: doc.url,
      logo: mediaLink(doc.logo),
      primary: doc.primary === true ? true : null,
      order: socialOrder.get(doc.id),
      payloadId: doc.id,
    }),
  );
}

const home = db.homepage();
put(
  "pages/home.md",
  note(
    {
      publish: published(home),
      title: home.title,
      image: mediaLink(home.image),
    },
    lexicalToMarkdown(stateOf(home.bio), context("pages/home")),
  ),
);
put(
  "pages/about.md",
  note(
    { publish: published(home) },
    lexicalToMarkdown(stateOf(home.about), context("pages/about")),
  ),
);

// Write: a fresh site/ each run.
await rm(site, { recursive: true, force: true });
for (const [path, text] of files) {
  await mkdir(join(site, path, ".."), { recursive: true });
  await writeFile(join(site, path), text);
}
await mkdir(join(site, "assets"), { recursive: true });
const sidecar: JsonObject[] = [];
for (const doc of media) {
  const name = mediaNames.get(doc.id) ?? "";
  await copyFile(
    join(resolve(values.media), String(doc.filename)),
    join(site, "assets", name),
  ).catch((error: Error) => warnings.push(`media ${doc.id}: ${error.message}`));
  sidecar.push({
    id: doc.id,
    file: name,
    mimeType: doc.mimeType,
    alt: doc.alt ?? null,
    contrast: doc.contrast ?? null,
    darkVariant: doc.darkVariant ?? null,
    folder: db.folderName(doc.folder),
    directusId: doc.directusId ?? null,
    width: doc.width ?? null,
    height: doc.height ?? null,
  });
}
await writeFile(
  join(site, "assets", "media.json"),
  `${JSON.stringify({ version: 1, files: sidecar }, null, 2)}\n`,
);

console.log(
  `wrote ${files.size} notes and ${media.length} media files to ${site}`,
);
for (const warning of warnings) console.warn(`warning: ${warning}`);
