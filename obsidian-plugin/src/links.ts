// Links into Obsidian from the website's admin mode:
//
//   obsidian://rgo-site?vault=2ndbrain&action=open&file=site/posts/x.md
//   obsidian://rgo-site?vault=2ndbrain&action=new&collection=posts
//
// The note goes in `file`, never `path`: Obsidian's main process reads `path`
// as an absolute filesystem path, looks for the vault containing it, and
// shows "Vault not found" without dispatching the link.
//
// Obsidian sets `action` to the handler's name ("rgo-site"), replacing the
// link's own `action`, so the kind of link is read from `file` or
// `collection` when `action` is not "open" or "new".

import { FOLDER_OF, type NoteKind } from "./templates";

export const PROTOCOL_ACTION = "rgo-site";

export type DeepLink =
  | { kind: "open"; path: string }
  | { kind: "new"; note: NoteKind }
  | { kind: "error"; message: string };

const KINDS = ["post", "fave", "use", "cv"] as const satisfies NoteKind[];

/** The note kind for a collection name (`posts`) or a kind (`post`). */
export function collectionKind(collection: string): NoteKind | undefined {
  const name = collection.trim().toLowerCase();
  return KINDS.find((kind) => name === kind || name === FOLDER_OF[kind]);
}

/** A vault-relative note path, or undefined when it is not one. */
export function notePath(raw: string): string | undefined {
  const parts = raw
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part !== "" && part !== ".");
  if (!parts.length || parts.some((part) => part === "..")) return undefined;
  const path = parts.join("/");
  // Notes and Bases dashboards (site/bases/*.base) open as they are;
  // a path without an extension is a note.
  return /\.(md|base)$/.test(path) ? path : `${path}.md`;
}

export function parseDeepLink(
  params: Partial<Record<string, string>>,
): DeepLink {
  const path = params.file;
  const collection = params.collection;
  const action =
    params.action === "open" || params.action === "new"
      ? params.action
      : path !== undefined
        ? "open"
        : collection !== undefined
          ? "new"
          : undefined;
  if (action === "open") {
    const note = path === undefined ? undefined : notePath(path);
    return note
      ? { kind: "open", path: note }
      : { kind: "error", message: `not a note path: ${path ?? "(none)"}` };
  }
  if (action === "new") {
    const note =
      collection === undefined ? undefined : collectionKind(collection);
    return note
      ? { kind: "new", note }
      : {
          kind: "error",
          message: `no template for "${collection ?? ""}" (use ${Object.values(FOLDER_OF).join(", ")})`,
        };
  }
  return { kind: "error", message: "the link needs a file or a collection" };
}
