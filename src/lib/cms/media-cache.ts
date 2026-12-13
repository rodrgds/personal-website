// In-memory cache of Payload media responses for the /media route: kept for
// an hour, bounded by total bytes with the least recently used entry evicted
// first, and concurrent requests for a file share one upstream fetch.
//
// Keys are `/assets/<id>?width=&withoutEnlargement=&format=&transforms=`
// paths (the CV's PDF builder uses them too); `<id>` is a Payload media id
// or an old Directus file UUID. The file is read from Payload and resized or
// converted here with sharp. SVGs pass through untouched.
import { createHash } from "node:crypto";

import sharp from "sharp";

import {
  isJsonNumber,
  isJsonObject,
  type JsonObject,
  type JsonValue,
} from "../json";
import { getStore } from "../personal-data/store";
import { getSnapshot, isVault, readAsset } from "../vault/store";

const MAX_BYTES = 64 * 1024 * 1024;
const FRESH_MS = 60 * 60 * 1000;
const INDEX_MS = 5 * 60 * 1000;
const FORMATS = {
  webp: "image/webp",
  avif: "image/avif",
  jpg: "image/jpeg",
  png: "image/png",
} as const;

interface MediaRow extends JsonObject {
  id: number;
  filename: string;
  mimeType: string;
  directusId: string | null;
}

export interface MediaFile {
  id: number;
  filename: string;
  mimeType: string;
}

let index: { at: number; byId: Map<string, MediaFile> } | undefined;
let indexing: Promise<Map<string, MediaFile>> | undefined;

function loadIndex(): Promise<Map<string, MediaFile>> {
  indexing ??= getStore()
    .readAll<MediaRow>("media", {
      fields: ["id", "filename", "mimeType", "directusId"],
    })
    .then((rows) => {
      const byId = new Map<string, MediaFile>();
      for (const row of rows) {
        const file = {
          id: row.id,
          filename: row.filename,
          mimeType: row.mimeType,
        };
        byId.set(String(row.id), file);
        if (row.directusId) byId.set(row.directusId.toLowerCase(), file);
      }
      index = { at: Date.now(), byId };
      return byId;
    })
    .finally(() => {
      indexing = undefined;
    });
  return indexing;
}

// Vault media types come from the file extension the publisher and the VPS
// receiver allow, never from media.json, which the NAS writes.
const VAULT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm",
  woff: "font/woff",
  woff2: "font/woff2",
} satisfies Record<string, string>;

function vaultType(file: string): string {
  const extension = file.split(".").pop()?.toLowerCase() ?? "";
  return (
    Object.entries(VAULT_TYPES).find(([name]) => name === extension)?.[1] ??
    "application/octet-stream"
  );
}

/** The media file for a Payload id or an old Directus UUID. */
export async function resolveMedia(id: string): Promise<MediaFile | undefined> {
  const key = id.toLowerCase();
  if (isVault()) {
    // site/assets/media.json keeps the Payload ids and Directus UUIDs.
    const { media } = await getSnapshot();
    const file = media.byId.get(key) ?? media.byDirectusId.get(key);
    return file
      ? { id: file.id, filename: file.file, mimeType: vaultType(file.file) }
      : undefined;
  }
  if (index && Date.now() - index.at < INDEX_MS) {
    const hit = index.byId.get(key);
    if (hit) return hit;
  }
  // A miss may be a file added since; look again, at most once at a time.
  return (await loadIndex()).get(key);
}

export interface Entry {
  body: ArrayBuffer;
  headers: Array<[string, string]>;
  at: number;
}

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry | "missing" | "failed">>();
let totalBytes = 0;

function forget(key: string): void {
  const old = entries.get(key);
  if (!old) return;
  entries.delete(key);
  totalBytes -= old.body.byteLength;
}

function remember(key: string, entry: Entry): void {
  forget(key);
  if (entry.body.byteLength > MAX_BYTES / 8) return;
  entries.set(key, entry);
  totalBytes += entry.body.byteLength;
  for (const oldest of entries.keys()) {
    if (totalBytes <= MAX_BYTES) break;
    forget(oldest);
  }
}

interface Transform {
  width?: number;
  withoutEnlargement: boolean;
  format?: keyof typeof FORMATS;
  brightness?: number;
}

function isFormat(value: string): value is keyof typeof FORMATS {
  return value in FORMATS;
}

function parseTransform(query: URLSearchParams): Transform {
  const width = Number(query.get("width"));
  const format = query.get("format") ?? "";
  const transform: Transform = {
    withoutEnlargement: query.get("withoutEnlargement") === "true",
  };
  if (Number.isInteger(width) && width > 0) transform.width = width;
  if (isFormat(format)) transform.format = format;
  // Only the one transform the CV uses: `[["modulate", {brightness}]]`.
  try {
    // SAFETY: JSON.parse yields JSON values; each is checked before use.
    const parsed = JSON.parse(query.get("transforms") ?? "[]") as JsonValue;
    if (Array.isArray(parsed)) {
      for (const step of parsed) {
        if (!Array.isArray(step) || step[0] !== "modulate") continue;
        const options = step[1];
        if (isJsonObject(options) && isJsonNumber(options.brightness)) {
          transform.brightness = options.brightness;
        }
      }
    }
  } catch {
    // Not JSON: no transforms.
  }
  return transform;
}

/** A file as uploaded: from site/assets with the vault source, else from
 * Payload. */
async function readOriginal(
  filename: string,
): Promise<Buffer | "missing" | "failed"> {
  if (isVault()) {
    return readAsset(filename).catch((error: NodeJS.ErrnoException) =>
      error.code === "ENOENT" ? "missing" : "failed",
    );
  }
  const upstream = await getStore().fetchRaw(
    `/api/media/file/${encodeURIComponent(filename)}`,
  );
  if (!upstream.ok) {
    return upstream.status === 403 || upstream.status === 404
      ? "missing"
      : "failed";
  }
  return Buffer.from(await upstream.arrayBuffer());
}

async function fetchEntry(path: string): Promise<Entry | "missing" | "failed"> {
  const url = new URL(path, "http://media.invalid");
  const id = url.pathname.split("/").pop() ?? "";
  const file = await resolveMedia(id);
  if (!file) return "missing";
  const original = await readOriginal(file.filename);
  if (original === "missing" || original === "failed") return original;
  let body = original;
  let type = file.mimeType;
  const transform = parseTransform(url.searchParams);
  const wanted =
    transform.width !== undefined ||
    transform.format !== undefined ||
    transform.brightness !== undefined;
  if (wanted && !type.includes("svg")) {
    let image = sharp(body).rotate();
    if (transform.width) {
      image = image.resize({
        width: transform.width,
        withoutEnlargement: transform.withoutEnlargement,
      });
    }
    if (transform.brightness !== undefined) {
      image = image.modulate({ brightness: transform.brightness });
    }
    if (transform.format) {
      image = image.toFormat(
        transform.format === "jpg" ? "jpeg" : transform.format,
      );
      type = FORMATS[transform.format];
    }
    body = await image.toBuffer();
  }
  const etag = `"${createHash("sha1").update(body).digest("hex").slice(0, 20)}"`;
  return {
    body: new Uint8Array(body).buffer,
    headers: [
      ["content-type", type],
      ["etag", etag],
    ],
    at: Date.now(),
  };
}

export async function load(
  path: string,
): Promise<Entry | "missing" | "failed"> {
  const cached = entries.get(path);
  if (cached && Date.now() - cached.at < FRESH_MS) {
    // Most recently used goes to the end of the eviction order.
    entries.delete(path);
    entries.set(path, cached);
    return cached;
  }
  const pending = inflight.get(path);
  if (pending) return pending;
  const request = fetchEntry(path)
    .then((entry) => {
      if (entry !== "missing" && entry !== "failed") remember(path, entry);
      return entry;
    })
    .finally(() => inflight.delete(path));
  inflight.set(path, request);
  return request;
}

/** The cache key the /media route uses for a file at a width. */
export function assetPath(id: string, width: number, format?: string): string {
  return `/assets/${id}?width=${width}&withoutEnlargement=true${format ? `&format=${format}` : ""}`;
}

/**
 * Fetch files into the cache in the background, a few at a time, so the first
 * visit after a restart finds them. Failures are ignored; the route retries.
 */
export function warmAssets(paths: string[], parallel = 8): void {
  const queue = [...paths];
  const worker = async (): Promise<void> => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      await load(path).catch(() => undefined);
    }
  };
  for (let i = 0; i < parallel; i++) void worker();
}
