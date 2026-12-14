// The vault snapshot: the publishable notes the NAS exports from Obsidian
// into CONTENT_DIR (docs/vault-content.md). Read with CONTENT_SOURCE=vault.
//
// Every exported note under site/ is read: the NAS exports only what was
// published. A note whose frontmatter does not match its folder's schema is
// skipped and logged.
// The snapshot is cached like the Payload loaders (cachedLoader), so
// /api/refresh after an export shows it at once.

import { AsyncLocalStorage } from "node:async_hooks";
import { existsSync } from "node:fs";
import { readdir, readFile, realpath } from "node:fs/promises";
import { join, sep } from "node:path";
import { parse } from "yaml";
import type { z } from "zod";

import { cachedLoader } from "../cms/cache";
import { logoOf, splitFrontmatter, type Logo } from "./conventions";
import {
  FOLDERS,
  folderOf,
  issuesOf,
  MediaFileSchema,
  MediaIndexSchema,
  type CVEntryData,
  type CVSkillData,
  type FaveData,
  type Folder,
  type MediaFile,
  type PageData,
  type PostData,
  type SocialData,
  type UseData,
} from "./schemas";

export function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess !== undefined) return fromProcess;
  // SAFETY: Astro types import.meta.env with known keys only; these are
  // read by name at runtime (it is undefined outside Vite).
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  return env?.[name];
}

let warnedNoSnapshot = false;

/** Whether content comes from the vault snapshot instead of Payload. With
 * CONTENT_SOURCE=vault but no snapshot yet (no CONTENT_DIR/site), the site
 * keeps reading Payload rather than failing every content route. */
export function isVault(): boolean {
  if (readEnv("CONTENT_SOURCE") !== "vault") return false;
  const dir = readEnv("CONTENT_DIR");
  if (dir && existsSync(join(dir, "site"))) return true;
  if (!warnedNoSnapshot) {
    warnedNoSnapshot = true;
    warn(
      `no snapshot at ${dir ?? "(CONTENT_DIR unset)"}/site: reading Payload`,
    );
  }
  return false;
}

/** The snapshot root: the directory that holds site/. */
export function contentDir(): string {
  const dir = readEnv("CONTENT_DIR");
  if (!dir) throw new Error("CONTENT_SOURCE=vault needs CONTENT_DIR");
  return dir;
}

export interface Note<T> {
  /** The file name without `.md`: what wikilinks name. */
  name: string;
  /** The path under the snapshot root, for logs. */
  path: string;
  data: T;
  /** The Markdown after the frontmatter. */
  body: string;
}

export interface Snapshot {
  /** The snapshot directory this was read from, with links resolved, so
   * assets come from the same snapshot as the index that names them. */
  root: string;
  posts: Note<PostData>[];
  cv: Note<CVEntryData>[];
  cvSkills: Note<CVSkillData>[];
  faves: Note<FaveData>[];
  uses: Note<UseData>[];
  socials: Note<SocialData>[];
  pages: Map<string, Note<PageData>>;
  /** Files in site/assets by name, by id and by old Directus UUID. */
  media: {
    byName: Map<string, MediaFile>;
    byId: Map<string, MediaFile>;
    byDirectusId: Map<string, MediaFile>;
  };
  /** Pages of published posts and CV entries by note name. */
  noteUrls: Map<string, string>;
  /** Logos by media id. */
  logos: Map<string, Logo>;
}

function warn(message: string): void {
  console.warn(`[vault] ${message}`);
}

/** A note's record, or the problems that keep it from being one. */
export function parseNote<F extends Folder>(
  folder: F,
  path: string,
  source: string,
): { note: Note<z.infer<(typeof FOLDERS)[F]>> } | { issues: string[] } {
  const { yaml, body } = splitFrontmatter(source);
  let data: unknown;
  try {
    data = yaml ? parse(yaml) : undefined;
  } catch (error) {
    return { issues: [`frontmatter is not YAML (${String(error)})`] };
  }
  // The NAS exports only published notes, so every note here is one.
  if (!(data instanceof Object)) return { issues: ["no frontmatter"] };
  const result = FOLDERS[folder].safeParse(data);
  if (!result.success) return { issues: issuesOf(result.error) };
  const name = (path.split("/").pop() ?? "").replace(/\.md$/i, "");
  // SAFETY: FOLDERS[folder] is the schema of this folder, so its output is
  // the folder's data type; TypeScript cannot follow the generic index.
  const note = {
    name,
    path,
    data: result.data as z.infer<(typeof FOLDERS)[F]>,
    body,
  };
  return { note };
}

/** A note's record, or undefined when it is invalid (logged). */
function readNote<F extends Folder>(
  folder: F,
  path: string,
  source: string,
): Note<z.infer<(typeof FOLDERS)[F]>> | undefined {
  const result = parseNote(folder, path, source);
  if ("note" in result) return result.note;
  warn(`${path}: skipped, ${result.issues.join("; ")}`);
  return undefined;
}

/** The media index from the text of site/assets/media.json; undefined
 * means the file is missing. */
export function parseMedia(text: string | undefined): Snapshot["media"] {
  const media: Snapshot["media"] = {
    byName: new Map(),
    byId: new Map(),
    byDirectusId: new Map(),
  };
  if (text === undefined) {
    warn("site/assets/media.json is missing: no media");
    return media;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  const index = MediaIndexSchema.safeParse(json);
  if (!index.success) {
    warn("site/assets/media.json does not match its schema: no media");
    return media;
  }
  for (const item of index.data.files) {
    const file = MediaFileSchema.safeParse(item);
    if (!file.success) {
      warn(`media.json: skipped ${JSON.stringify(item)}`);
      continue;
    }
    const { id, file: name, directusId } = file.data;
    if (media.byName.has(name) || media.byId.has(String(id))) {
      warn(`media.json: ${name} (${id}) is listed twice, skipped`);
      continue;
    }
    media.byName.set(name, file.data);
    media.byId.set(String(id), file.data);
    if (directusId) media.byDirectusId.set(directusId.toLowerCase(), file.data);
  }
  return media;
}

/** The notes of a snapshot by folder, each folder sorted by path. */
export type Parsed = {
  [F in Folder]: Note<z.infer<(typeof FOLDERS)[F]>>[];
};

/** The snapshot's notes by folder: the inverse of buildSnapshot. */
export function parsedOf(snapshot: Snapshot): Parsed {
  return {
    posts: [...snapshot.posts],
    cv: [...snapshot.cv],
    "cv-skills": [...snapshot.cvSkills],
    faves: [...snapshot.faves],
    uses: [...snapshot.uses],
    socials: [...snapshot.socials],
    pages: [...snapshot.pages.values()],
  };
}

/** The snapshot of already parsed notes and a media index: the one place
 * that indexes them, for a snapshot read from disk and for a draft overlay.
 * Sorts the notes in `parsed`. */
export function buildSnapshot(
  root: string,
  parsed: Parsed,
  media: Snapshot["media"],
): Snapshot {
  for (const notes of Object.values(parsed)) {
    notes.sort((a, b) => a.path.localeCompare(b.path));
  }
  const noteUrls = new Map<string, string>();
  for (const [notes, prefix] of [
    [parsed.posts, "/posts/"],
    [parsed.cv, "/cv/"],
  ] as const) {
    for (const note of notes) {
      if (noteUrls.has(note.name)) {
        warn(`${note.path}: another post or CV entry is named ${note.name}`);
        continue;
      }
      noteUrls.set(note.name, `${prefix}${note.data.slug}`);
    }
  }
  const logos = new Map<string, Logo>();
  for (const file of media.byId.values()) {
    if (file.folder !== "Logos") continue;
    logos.set(
      String(file.id),
      logoOf(file.contrast, file.darkVariant ? String(file.darkVariant) : null),
    );
  }
  return {
    root,
    posts: parsed.posts,
    cv: parsed.cv,
    cvSkills: parsed["cv-skills"],
    faves: parsed.faves,
    uses: parsed.uses,
    socials: parsed.socials,
    pages: new Map(parsed.pages.map((note) => [note.name, note])),
    media,
    noteUrls,
    logos,
  };
}

/** Read the snapshot at `root` (the directory holding site/). */
export async function loadSnapshot(dir: string): Promise<Snapshot> {
  // `current` is swapped atomically by the receiver: resolve it once so one
  // load never mixes two snapshots.
  const root = await realpath(dir);
  const site = join(root, "site");
  const parsed: Parsed = {
    posts: [],
    cv: [],
    "cv-skills": [],
    faves: [],
    uses: [],
    socials: [],
    pages: [],
  };
  const files = (await readdir(site, { recursive: true }))
    .map((file) => file.split(sep).join("/"))
    .sort();
  await Promise.all(
    files.map(async (file) => {
      const folder = folderOf(file);
      if (!folder) return;
      const source = await readFile(join(site, file), "utf8");
      const note = readNote(folder, `site/${file}`, source);
      if (!note) return;
      // SAFETY: readNote returns the note type of the folder it was given.
      (parsed[folder] as Note<unknown>[]).push(note);
    }),
  );
  const mediaText = await readFile(
    join(site, "assets", "media.json"),
    "utf8",
  ).catch(() => undefined);
  return buildSnapshot(root, parsed, parseMedia(mediaText));
}

const drafts = new AsyncLocalStorage<Snapshot>();

/** Run `fn` with `snapshot` as what getSnapshot returns to it and to
 * everything it awaits, and to nothing else. */
export function withSnapshot<T>(snapshot: Snapshot, fn: () => Promise<T>) {
  return drafts.run(snapshot, fn);
}

const cachedSnapshot = cachedLoader("vault", () => loadSnapshot(contentDir()));

/** The current snapshot, cached; inside withSnapshot, that one. */
export function getSnapshot(): Promise<Snapshot> {
  const draft = drafts.getStore();
  return draft ? Promise.resolve(draft) : cachedSnapshot();
}

/** The media id of a link property (`"[[file.png]]"`), or null. */
export function mediaIdOf(
  snapshot: Snapshot,
  value: string | null | undefined,
  path: string,
): string | null {
  if (!value) return null;
  const name =
    (/^\[\[([^\]|#]+)/.exec(value)?.[1] ?? "").split("/").pop() ?? "";
  const file = snapshot.media.byName.get(name.trim());
  if (!file) {
    warn(`${path}: no file named ${name} in site/assets`);
    return null;
  }
  return String(file.id);
}

/** A file in site/assets, read from the snapshot its index came from. */
export async function readAsset(name: string): Promise<Buffer> {
  const { root } = await getSnapshot();
  return readFile(join(root, "site", "assets", name));
}
