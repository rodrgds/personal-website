// site/assets/media.json, the media sidecar (docs/vault-content.md,
// "Media"): reading it with the site's schema and adding new files to it.

import { logoOf, type Logo } from "../../src/lib/vault/conventions";
import {
  MediaFileSchema,
  MediaIndexSchema,
  type MediaFile,
} from "../../src/lib/vault/schemas";

export const ASSETS = "site/assets";
export const MEDIA_JSON = `${ASSETS}/media.json`;

export class MediaIndex {
  readonly byName = new Map<string, MediaFile>();
  readonly byId = new Map<number, MediaFile>();
  /** Entries the site would skip, as messages. */
  readonly problems: string[] = [];

  static parse(text: string | undefined): MediaIndex {
    const index = new MediaIndex();
    if (text === undefined) {
      index.problems.push(`${MEDIA_JSON} is missing`);
      return index;
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch (error) {
      index.problems.push(`${MEDIA_JSON} is not JSON: ${String(error)}`);
      return index;
    }
    const parsed = MediaIndexSchema.safeParse(json);
    if (!parsed.success) {
      index.problems.push(`${MEDIA_JSON} does not match its schema`);
      return index;
    }
    for (const item of parsed.data.files) {
      const file = MediaFileSchema.safeParse(item);
      if (!file.success) {
        index.problems.push(`skipped ${JSON.stringify(item)}`);
        continue;
      }
      const { id, file: name } = file.data;
      if (index.byName.has(name) || index.byId.has(id)) {
        index.problems.push(`${name} (${id}) is listed twice`);
        continue;
      }
      index.byName.set(name, file.data);
      index.byId.set(id, file.data);
    }
    return index;
  }

  /** A file by an embed or link target (folders ignored). */
  get(target: string): MediaFile | undefined {
    const name = (target.split("/").pop() ?? "").trim();
    return this.byName.get(name);
  }

  /** How a logo adapts to the page, as the site works it out. */
  logo(file: MediaFile): Logo | undefined {
    if (file.folder !== "Logos") return undefined;
    return logoOf(
      file.contrast,
      file.darkVariant ? String(file.darkVariant) : null,
    );
  }

  /** Every logo, by file name. */
  logos(): MediaFile[] {
    return [...this.byName.values()]
      .filter((file) => file.folder === "Logos")
      .sort((a, b) => a.file.localeCompare(b.file));
  }
}

/** What a new file's entry needs. */
export interface NewMedia {
  file: string;
  mimeType: string;
  width?: number;
  height?: number;
  alt?: string;
}

/** An entry as written to media.json. */
interface MediaEntry {
  id: number;
  file: string;
  mimeType: string;
  alt: string;
  contrast: null;
  darkVariant: null;
  folder: null;
  width?: number;
  height?: number;
}

/** media.json with `added` appended under new ids (one more than the
 * highest in use), leaving the existing entries as they were. Files
 * already listed by name are not added again. */
export function addMedia(text: string | undefined, added: NewMedia[]): string {
  const json: { version: 1; files: unknown[] } = text
    ? MediaIndexSchema.parse(JSON.parse(text))
    : { version: 1, files: [] };
  const taken = new Set<string>();
  let next = 1;
  for (const item of json.files) {
    const file = MediaFileSchema.safeParse(item);
    if (!file.success) continue;
    taken.add(file.data.file);
    next = Math.max(next, file.data.id + 1);
  }
  for (const media of added) {
    if (taken.has(media.file)) continue;
    taken.add(media.file);
    const entry: MediaEntry = {
      id: next,
      file: media.file,
      mimeType: media.mimeType,
      alt: media.alt ?? "",
      contrast: null,
      darkVariant: null,
      folder: null,
    };
    if (media.width && media.height) {
      entry.width = media.width;
      entry.height = media.height;
    }
    json.files.push(entry);
    next += 1;
  }
  return `${JSON.stringify(json, null, 2)}\n`;
}

const UNSAFE_NAME = /[/\\[\]|#^:*?"<>]/g;

/** A file name media.json accepts that no file in `taken` has. */
export function assetName(
  original: string,
  taken: (name: string) => boolean,
  now = new Date(),
): string {
  const dot = original.lastIndexOf(".");
  const ext = dot > 0 ? original.slice(dot).toLowerCase() : ".png";
  let stem = (dot > 0 ? original.slice(0, dot) : original)
    .replace(UNSAFE_NAME, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|-+$/g, "")
    .toLowerCase();
  // Clipboard pictures are all "image.png": name them by the time.
  if (!stem || stem === "image" || stem.startsWith("pasted-image")) {
    const stamp = now
      .toISOString()
      .slice(0, 19)
      .replace(/[-:]/g, "")
      .replace("T", "-");
    stem = `pasted-${stamp}`;
  }
  let name = `${stem}${ext}`;
  for (let n = 2; taken(name); n += 1) name = `${stem}-${n}${ext}`;
  return name;
}
