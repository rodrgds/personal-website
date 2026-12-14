// The live preview of a draft note (docs/vault-content.md): the cached
// snapshot with the draft laid over it, for one request. Never logs the
// draft's text.

import { folderOf, type Folder } from "./schemas";
import { splitFrontmatter, stripComments } from "./conventions";
import { z } from "zod";

import {
  buildSnapshot,
  getSnapshot,
  parseMedia,
  parseNote,
  parsedOf,
  type Note,
  type Snapshot,
} from "./store";

export const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;

const RequestSchema = z.object({
  path: z.string(),
  text: z.string(),
  media: z.string().nullish(),
});

export interface PreviewRequest {
  folder: Folder;
  /** `site/<folder>/<name>.md`. */
  path: string;
  text: string;
  media: string | null;
}

/** A draft request from its JSON body, or why it is refused. */
export function parsePreviewRequest(
  body: string,
): PreviewRequest | { error: string } {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return { error: "body is not JSON" };
  }
  const request = RequestSchema.safeParse(json);
  if (!request.success) {
    return { error: "body must be {path, text, media: string | null}" };
  }
  const { path, text, media } = request.data;
  const folder = /^site\/[^/]+(?:\/[^/]+)*\/[^/]+\.md$/.test(path)
    ? folderOf(path.slice("site/".length))
    : undefined;
  if (!folder || path.split("/").some((part) => part === "..")) {
    return { error: "path must be site/<folder>/<name>.md" };
  }
  return { folder, path, text, media: media ?? null };
}

/** The note as the NAS publishes it: the frontmatter as written, the
 * comments stripped from the body. */
export function publishedNote(text: string): string {
  const source = text.replace(/^﻿/, "");
  const { body } = splitFrontmatter(source);
  return source.slice(0, source.length - body.length) + stripComments(body);
}

/** The page that shows a note. */
export function pageOf(folder: Folder, note: Note<{ slug?: string }>): string {
  switch (folder) {
    case "posts":
      return `/posts/${note.data.slug}`;
    case "cv":
      return `/cv/${note.data.slug}`;
    case "cv-skills":
      return "/cv";
    case "faves":
      return "/faves";
    case "uses":
      return "/uses";
    default:
      return "/";
  }
}

/** The snapshot with the draft laid over it, or the draft's problems. */
export async function overlay(
  request: PreviewRequest,
): Promise<{ snapshot: Snapshot; page: string } | { issues: string[] }> {
  const { folder, path } = request;
  const result = parseNote(folder, path, publishedNote(request.text));
  if ("issues" in result) return result;
  const base = await getSnapshot();
  const parsed = parsedOf(base);
  // SAFETY: parseNote returned the note type of this folder; TypeScript
  // cannot follow the generic index.
  const notes = parsed[folder] as Note<unknown>[];
  const at = notes.findIndex((note) => note.path === path);
  if (at >= 0) notes[at] = result.note;
  else notes.push(result.note);
  const media = request.media === null ? base.media : parseMedia(request.media);
  return {
    snapshot: buildSnapshot(base.root, parsed, media),
    // SAFETY: the folder's schema decides whether the data has a slug.
    page: pageOf(folder, result.note as Note<{ slug?: string }>),
  };
}
