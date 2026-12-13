// The vault migration's acceptance check. Serves a copy of Payload's
// database through a stand-in for Payload's REST API, then reads every
// record through the site's own loaders twice, from Payload and from the
// vault snapshot, and compares them: fields equal, rich text rendered to
// the same HTML (whitespace normalised). Also checks media ids, the
// Directus redirects and the publish rule.
//
//   bun scripts/vault-parity.ts --db <cms.db> --vault <snapshot root>
//
// Exits non-zero on any difference.

import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { toHtml } from "hast-util-to-html";
import rehypeParse from "rehype-parse";
import { unified } from "unified";

import type { RichText } from "../src/lib/cms/richtext";
import { stateOf } from "../src/lib/cms/richtext";
import { isJsonString } from "../src/lib/json";
import { MediaFileSchema, MediaIndexSchema } from "../src/lib/vault/schemas";
import { PayloadDb, type Doc } from "./vault/payload-db";
import { renderedText } from "./vault/plain-markdown";

const { values } = parseArgs({
  options: { db: { type: "string" }, vault: { type: "string" } },
});
if (!values.db || !values.vault) {
  console.error(
    "usage: bun scripts/vault-parity.ts --db <cms.db> --vault <dir>",
  );
  process.exit(2);
}
const vaultDir = resolve(values.vault);
const db = new PayloadDb(resolve(values.db));

// --------------------------------------------------------------------------
// A stand-in for Payload's REST API, enough for src/lib/cms/.

function matches(doc: Doc, where: Map<string, [string, string]>): boolean {
  for (const [field, [operator, operand]] of where) {
    let value: unknown;
    if (field === "folder.name") value = db.folderName(doc.folder);
    else value = doc[field];
    const text = value === null || value === undefined ? "null" : String(value);
    if (operator === "equals" && text !== operand) return false;
    if (operator === "not_equals" && text === operand) return false;
  }
  return true;
}

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const url = new URL(request.url);
    const depth = Number(url.searchParams.get("depth") ?? 0);
    if (url.pathname === "/api/globals/homepage") {
      const doc = db.homepage();
      return Response.json(depth ? db.populate("homepage", doc) : doc);
    }
    const file = /^\/api\/media\/file\/([^/]+)$/.exec(url.pathname)?.[1];
    if (file) {
      return new Response(
        Bun.file(
          join(
            resolve(values.db ?? ""),
            "..",
            "media",
            decodeURIComponent(file),
          ),
        ),
      );
    }
    const collection = url.pathname.replace(/^\/api\//, "");
    const where = new Map<string, [string, string]>();
    for (const [key, value] of url.searchParams) {
      const match = /^where\[([^\]]+)\]\[([^\]]+)\]$/.exec(key);
      if (match?.[1] && match[2]) where.set(match[1], [match[2], value]);
    }
    let docs = db.docs(collection).filter((doc) => matches(doc, where));
    const sort = url.searchParams.get("sort");
    if (sort === "-publishedAt") {
      docs = [...docs].sort((a, b) =>
        String(b.publishedAt).localeCompare(String(a.publishedAt)),
      );
    }
    if (depth) docs = docs.map((doc) => db.populate(collection, doc));
    return Response.json({ docs, hasNextPage: false, totalDocs: docs.length });
  },
});

process.env.PAYLOAD_URL = `http://127.0.0.1:${server.port}`;
process.env.PAYLOAD_API_KEY = "parity";
process.env.CONTENT_DIR = vaultDir;

const content = await import("../src/lib/cms/content");
const cv = await import("../src/lib/cms/cv");
const homepage = await import("../src/lib/cms/homepage");
const logos = await import("../src/lib/cms/logos");
const richtext = await import("../src/lib/cms/richtext");
const mediaCache = await import("../src/lib/cms/media-cache");
const cache = await import("../src/lib/cms/cache");

function source<T>(
  which: "payload" | "vault",
  read: () => Promise<T>,
): Promise<T> {
  if (which === "vault") process.env.CONTENT_SOURCE = "vault";
  else delete process.env.CONTENT_SOURCE;
  return read();
}

// --------------------------------------------------------------------------
// Comparison

const failures: string[] = [];
const counts = { richText: 0, richTextEqual: 0, records: 0, recordsEqual: 0 };

const BLOCK_TAGS =
  /\s*(<\/?(?:p|h[1-6]|ul|ol|li|blockquote|div|figure|figcaption|pre|table|thead|tbody|tr|th|td|hr|details|summary|br|picture|source|link|style|script)\b[^>]*>)\s*/g;

/** HTML parsed and written back the same way, whitespace runs as one
 * space, none around block tags, and `</strong><strong>` joined (Markdown
 * merges neighbouring runs of one format; Lexical keeps them apart). */
function normalise(html: string): string {
  const tree = unified().use(rehypeParse, { fragment: true }).parse(html);
  // Code keeps its whitespace exactly: set <pre> blocks aside first.
  const pre: string[] = [];
  return toHtml(tree)
    .replace(
      /<pre\b[\s\S]*?<\/pre>/g,
      (block) => `\uE000${pre.push(block) - 1}\uE000`,
    )
    .replace(/\s+/g, " ")
    .replace(BLOCK_TAGS, "$1")
    .replace(/<\/(strong|em|s)><\1>/g, "")
    .replace(
      /\uE000(\d+)\uE000/g,
      (_, index: string) => pre[Number(index)] ?? "",
    )
    .trim();
}

function firstDifference(a: string, b: string): string {
  let at = 0;
  while (at < a.length && a[at] === b[at]) at += 1;
  return `at ${at}:\n    payload: ${a.slice(Math.max(0, at - 80), at + 120)}\n    vault:   ${b.slice(Math.max(0, at - 80), at + 120)}`;
}

async function compareRichText(
  label: string,
  payload: Parameters<typeof richtext.renderRichText>[0],
  vault: Parameters<typeof richtext.renderRichText>[0],
  options: { video?: string } = {},
): Promise<void> {
  counts.richText += 1;
  const a = normalise(
    (await source("payload", () => richtext.renderRichText(payload, options)))
      .html,
  );
  const b = normalise(
    (await source("vault", () => richtext.renderRichText(vault, options))).html,
  );
  if (a === b) counts.richTextEqual += 1;
  else failures.push(`${label}: rich text differs ${firstDifference(a, b)}`);
}

function compareRecord<T>(label: string, a: T, b: T): void {
  counts.records += 1;
  const left = JSON.stringify(a);
  const right = JSON.stringify(b);
  if (left === right) counts.recordsEqual += 1;
  else
    failures.push(
      `${label}: fields differ\n    payload: ${left}\n    vault:   ${right}`,
    );
}

/** A record's fields to compare: without its body (compared as HTML) and
 * its note path (vault only). A fave comment written as the note's body is
 * compared as the text it renders to. */
function withoutBody<T extends { body?: unknown; notePath?: string }>(
  row: T,
): Omit<T, "body" | "notePath"> {
  const { body: _, notePath: __, ...rest } = row;
  if (!("commentBody" in rest)) return rest;
  const { commentBody, ...fave } = rest;
  // SAFETY: only faves have commentBody, a MarkdownBody.
  const { markdown } = commentBody as { markdown: string };
  return { ...fave, comment: renderedText(markdown) ?? markdown };
}

function byId<T extends { id: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((row) => [row.id, row]));
}

async function compareList<T extends { id: string; body?: RichText | null }>(
  name: string,
  read: () => Promise<T[]>,
  options: (row: T) => { video?: string } = () => ({}),
): Promise<void> {
  const payload = await source("payload", read);
  const vault = await source("vault", read);
  const order = (rows: T[]) => rows.map((row) => row.id).join(",");
  if (name !== "cv" && order(payload) !== order(vault)) {
    failures.push(
      `${name}: order differs\n    payload: ${order(payload)}\n    vault:   ${order(vault)}`,
    );
  }
  const vaultRows = byId(vault);
  for (const row of payload) {
    const other = vaultRows.get(row.id);
    if (!other) {
      failures.push(`${name}/${row.id}: missing from the vault`);
      continue;
    }
    compareRecord(`${name}/${row.id}`, withoutBody(row), withoutBody(other));
    if ("body" in row && row.body) {
      await compareRichText(
        `${name}/${row.id}`,
        row.body,
        other.body ?? null,
        options(row),
      );
    }
  }
  for (const row of vault) {
    if (!payload.some((item) => item.id === row.id))
      failures.push(`${name}/${row.id}: only in the vault`);
  }
}

// Posts: the listed ones, and each one by slug (unlisted included).
await compareList("posts", content.getPosts);
for (const doc of db.docs("posts")) {
  const slug = String(doc.slug);
  const payload = await source("payload", () => content.getPost(slug));
  const vault = await source("vault", () => content.getPost(slug));
  if (!payload || !vault) {
    if (payload || vault)
      failures.push(`posts/${slug}: read from one source only`);
    continue;
  }
  if (payload.status === "unlisted") {
    compareRecord(`posts/${slug}`, withoutBody(payload), withoutBody(vault));
    await compareRichText(`posts/${slug}`, payload.body, vault.body);
  }
}
await compareList("cv", cv.getCVEntryRows, (row) => ({
  video: row.demoVideo ?? undefined,
}));
await compareList("uses", content.getUses);
await compareList("faves", content.getFaves);
await compareList("socials", content.getSocials);
compareRecord(
  "cv-skills",
  await source("payload", cv.getCVSkills),
  await source("vault", cv.getCVSkills),
);
compareRecord(
  "logos",
  [...(await source("payload", logos.getLogos))].sort(),
  [...(await source("vault", logos.getLogos))].sort(),
);

const homePayload = await source("payload", () =>
  homepage.getHomepageContent(),
);
const homeVault = await source("vault", () => homepage.getHomepageContent());
counts.richText += 2;
for (const field of ["bioHtml", "aboutHtml"] as const) {
  const a = normalise(homePayload[field]);
  const b = normalise(homeVault[field]);
  if (a === b) counts.richTextEqual += 1;
  else failures.push(`homepage.${field}: differs ${firstDifference(a, b)}`);
}
compareRecord(
  "homepage",
  { ...homePayload, bioHtml: "", aboutHtml: "" },
  { ...homeVault, bioHtml: "", aboutHtml: "" },
);

// Every rich text document in the database, hidden CV entries included
// (the loaders leave those out): its Lexical and its note's Markdown.
const { splitFrontmatter } = await import("../src/lib/vault/conventions");
const allDocs = { total: 0, equal: 0 };
for (const [collection, folder] of [
  ["posts", "posts"],
  ["cv-entries", "cv"],
] as const) {
  for (const doc of db.docs(collection)) {
    if (!doc.body) continue;
    allDocs.total += 1;
    const path = `site/${folder}/${String(doc.slug)}.md`;
    const { body } = splitFrontmatter(
      await readFile(join(vaultDir, path), "utf8"),
    );
    const options = {
      video: isJsonString(doc.demoVideo) ? doc.demoVideo : undefined,
    };
    const lexical = stateOf(db.populate(collection, doc).body);
    const a = normalise(
      (await source("payload", () => richtext.renderRichText(lexical, options)))
        .html,
    );
    const b = normalise(
      (
        await source("vault", () =>
          richtext.renderRichText({ markdown: body, path }, options),
        )
      ).html,
    );
    if (a === b) allDocs.equal += 1;
    else failures.push(`${path}: rich text differs ${firstDifference(a, b)}`);
  }
}
allDocs.total += 2;
allDocs.equal += [homePayload.bioHtml, homePayload.aboutHtml].filter(
  (html, index) =>
    normalise(html) ===
    normalise(index ? homeVault.aboutHtml : homeVault.bioHtml),
).length;

// --------------------------------------------------------------------------
// Media: every file in the sidecar, every reference, the Directus 301s.

const sidecar = {
  files: MediaIndexSchema.parse(
    JSON.parse(
      await readFile(join(vaultDir, "site/assets/media.json"), "utf8"),
    ),
  ).files.map((file) => MediaFileSchema.parse(file)),
};
const mediaIds = new Set(sidecar.files.map((file) => String(file.id)));
let mediaChecked = 0;
let directusChecked = 0;
for (const doc of db.docs("media")) {
  const entry = sidecar.files.find((file) => file.id === doc.id);
  if (!entry) {
    failures.push(`media ${doc.id}: not in media.json`);
    continue;
  }
  const original = await readFile(
    join(resolve(values.db), "..", "media", String(doc.filename)),
  ).catch(() => null);
  const copy = await readFile(join(vaultDir, "site/assets", entry.file)).catch(
    () => null,
  );
  if (!copy || (original && !copy.equals(original)))
    failures.push(`media ${doc.id}: ${entry.file} missing or changed`);
  const resolved = await source("vault", () =>
    mediaCache.resolveMedia(String(doc.id)),
  );
  if (resolved?.id !== doc.id)
    failures.push(`media ${doc.id}: /media/${doc.id} does not resolve`);
  else mediaChecked += 1;
  if (isJsonString(doc.directusId)) {
    const byUuid = await source("vault", () =>
      mediaCache.resolveMedia(String(doc.directusId)),
    );
    const byUuidPayload = await source("payload", () =>
      mediaCache.resolveMedia(String(doc.directusId)),
    );
    if (byUuid?.id !== doc.id || byUuidPayload?.id !== doc.id) {
      failures.push(
        `media ${doc.id}: Directus ${doc.directusId} does not map to it`,
      );
    } else directusChecked += 1;
  }
}
// The /media route's loader serves a vault file, resized.
const sample = sidecar.files.find((file) =>
  /\.(png|jpe?g|webp)$/i.test(file.file),
);
if (sample) {
  const served = await source("vault", () =>
    mediaCache.load(mediaCache.assetPath(String(sample.id), 64, "webp")),
  );
  if (served === "missing" || served === "failed")
    failures.push(
      `media ${sample.id}: the route could not serve it (${served})`,
    );
}

/** Every `/media/<id>` a rendered page or record names. */
const references = new Set<string>();
const collect = (value: string) => {
  for (const match of value.matchAll(/\/media\/(\d+)/g))
    references.add(match[1] ?? "");
};
for (const row of await source("vault", cv.getCVEntryRows)) {
  for (const id of [row.logo, row.image, row.cover]) if (id) references.add(id);
  collect(
    (await source("vault", () => richtext.renderRichText(row.body))).html,
  );
}
for (const post of await source("vault", content.getPosts)) {
  if (post.coverImage) references.add(post.coverImage);
  collect(
    (await source("vault", () => richtext.renderRichText(post.body))).html,
  );
}
for (const item of [
  ...(await source("vault", content.getUses)),
  ...(await source("vault", content.getSocials)),
]) {
  if (item.logo) references.add(item.logo);
}
for (const fave of await source("vault", content.getFaves))
  if (fave.image) references.add(fave.image);
collect(homeVault.bioHtml + homeVault.aboutHtml);
for (const id of references) {
  if (!mediaIds.has(id))
    failures.push(`/media/${id} is referenced but not in media.json`);
}

// --------------------------------------------------------------------------
// The publish rule: only notes under site/ with `publish: true` and valid
// frontmatter are ever returned.

const fixture = await mkdtemp(join(tmpdir(), "vault-publish-"));
const write = async (path: string, text: string) => {
  await mkdir(join(fixture, path, ".."), { recursive: true });
  await writeFile(join(fixture, path), text);
};
const post = (slug: string, extra: string) =>
  `---\n${extra}slug: ${slug}\ntitle: ${slug}\npublishedAt: "2020-01-01"\n---\n\nSee [[draft]] and [[published]].\n`;
await write("site/posts/published.md", post("published", "publish: true\n"));
await write("site/posts/draft.md", post("draft", "publish: false\n"));
await write("site/posts/no-flag.md", post("no-flag", ""));
await write(
  "site/posts/string-flag.md",
  post("string-flag", 'publish: "true"\n'),
);
await write(
  "site/posts/invalid.md",
  "---\npublish: true\nslug: invalid\n---\n",
);
await write(
  "site/posts/broken-yaml.md",
  "---\npublish: true\nslug: [broken\n---\n",
);
await write(
  "site/.obsidian/posts/hidden.md",
  post("hidden", "publish: true\n"),
);
await write("site/unknown/stray.md", post("stray", "publish: true\n"));
await write("posts/outside.md", post("outside", "publish: true\n"));
await write("drafts/site/posts/nested.md", post("nested", "publish: true\n"));
await write(
  "site/faves/draft-fave.md",
  "---\npublish: false\nslug: draft-fave\nkind: books\ntitle: x\n---\n",
);
await write(
  "site/faves/bad-rating.md",
  "---\npublish: true\nslug: bad-rating\nkind: books\ntitle: x\nrating: 9\n---\n",
);
await write("site/uses/draft-use.md", "---\nslug: draft-use\nname: x\n---\n");
await write(
  "site/socials/draft-social.md",
  "---\npublish: no\nslug: s\nlabel: x\nhandle: x\n---\n",
);
await write(
  "site/cv/draft-cv.md",
  "---\npublish: false\nslug: draft-cv\nkind: project\nname: x\nstartDate: 2020-01\n---\n",
);
await write(
  "site/pages/home.md",
  "---\npublish: false\ntitle: Draft title\n---\n\nDraft bio.\n",
);
await write("site/assets/media.json", '{"version":1,"files":[]}');
process.env.CONTENT_DIR = fixture;
cache.expireContent();
const warn = console.warn;
console.warn = () => undefined;
const publishedPosts = await source("vault", () =>
  content.getPost("published"),
);
const allSlugs = [
  ...(await source("vault", content.getPosts)).map((item) => item.id),
  ...(await source("vault", content.getFaves)).map((item) => item.id),
  ...(await source("vault", content.getUses)).map((item) => item.id),
  ...(await source("vault", content.getSocials)).map((item) => item.id),
  ...(await source("vault", cv.getCVEntryRows)).map((item) => item.id),
];
const home = await source("vault", () => homepage.getHomepageContent());
const html = publishedPosts
  ? (await source("vault", () => richtext.renderRichText(publishedPosts.body)))
      .html
  : "";
console.warn = warn;
const publishChecks = [
  [
    JSON.stringify(allSlugs) === '["published"]',
    `only "published" is served, got ${JSON.stringify(allSlugs)}`,
  ],
  [
    home.title === "Rodrigo Dias" && home.bioHtml === "",
    "a draft home page is not served",
  ],
  [
    html.includes('<a href="/posts/published">published</a>'),
    "a link to a published note resolves",
  ],
  [!html.includes("/posts/draft"), "a link to a draft stays text"],
] as const;
for (const [ok, label] of publishChecks)
  if (!ok) failures.push(`publish rule: ${label}`);

server.stop(true);

console.log(
  `rich text documents in the database: ${allDocs.equal}/${allDocs.total} equal`,
);
console.log(
  `rich text through the loaders: ${counts.richTextEqual}/${counts.richText} equal`,
);
console.log(`records: ${counts.recordsEqual}/${counts.records} equal`);
console.log(
  `media: ${mediaChecked}/${db.docs("media").length} resolve, ${directusChecked} Directus ids map, ${references.size} referenced ids all listed`,
);
console.log(
  `publish rule: ${publishChecks.filter(([ok]) => ok).length}/${publishChecks.length} checks pass`,
);
if (failures.length) {
  console.log(`\n${failures.length} failures:`);
  for (const failure of failures) console.log(`- ${failure}`);
  process.exit(1);
}
console.log("parity: no differences");
