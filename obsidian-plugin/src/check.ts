// Whether a note under site/ will be served, by the site's own rule
// (docs/vault-content.md, "Publishing"): the same frontmatter split,
// YAML parser and zod schemas the site reads the snapshot with.

import { parse } from "yaml";

import { splitFrontmatter } from "../../src/lib/vault/conventions";
import {
  FOLDERS,
  folderOf,
  issuesOf,
  type Folder,
} from "../../src/lib/vault/schemas";
import { publication } from "./snapshot";

/** The folder in the vault that the exporter copies. */
export const SITE_ROOT = "site";

export type NoteState =
  /** Not a note the site reads (outside site/ or its folders). */
  | "outside"
  /** No snapshot: not on the site. */
  | "draft"
  /** The snapshot has the note's current text. */
  | "published"
  /** A snapshot exists, but the note has been edited since. */
  | "changed";

export interface NoteCheck {
  state: NoteState;
  folder?: Folder;
  /** `field: problem` lines for the note as it would be published. A draft
   * with problems cannot be published; a published note with problems keeps
   * serving its snapshot. */
  issues: string[];
}

/** The path of a vault file under site/, or undefined outside it. */
export function sitePath(vaultPath: string): string | undefined {
  const prefix = `${SITE_ROOT}/`;
  return vaultPath.startsWith(prefix)
    ? vaultPath.slice(prefix.length)
    : undefined;
}

/** Whether a vault path is inside site/ at all (notes and assets). */
export function isSitePath(vaultPath: string): boolean {
  return sitePath(vaultPath) !== undefined;
}

/** Whether a vault path is a Markdown note inside site/ (not an asset or
 * a Bases dashboard in site/bases/). */
export function isSiteNote(vaultPath: string): boolean {
  return isSitePath(vaultPath) && vaultPath.endsWith(".md");
}

/** `snapshotText` is the text the site serves (undefined: no snapshot). */
export function checkNote(
  vaultPath: string,
  source: string,
  snapshotText?: string,
): NoteCheck {
  const path = sitePath(vaultPath);
  const folder = path === undefined ? undefined : folderOf(path);
  if (!folder) return { state: "outside", issues: [] };
  const state = publication(source, snapshotText);
  const { yaml } = splitFrontmatter(source);
  let data: unknown;
  try {
    data = yaml ? parse(yaml) : undefined;
  } catch (error) {
    return {
      state,
      folder,
      issues: [`(frontmatter): not YAML, ${String(error).split("\n")[0]}`],
    };
  }
  const fields = data instanceof Object ? data : {};
  const result = FOLDERS[folder].safeParse(fields);
  return {
    state,
    folder,
    issues: result.success ? [] : issuesOf(result.error),
  };
}

/** What a check means for the site, in one sentence. */
export function explain(check: NoteCheck): string {
  const problems = check.issues.length > 0;
  switch (check.state) {
    case "outside":
      return "Not a site note: only notes in site/<folder>/ are read.";
    case "draft":
      return problems
        ? "Draft: not on the site. It cannot be published until these problems are fixed."
        : "Draft: not on the site. Publish it to put it there.";
    case "changed":
      return problems
        ? "Changes not published, and they have problems. The site keeps serving the last published version; fix them before publishing."
        : "Changes not published: the site serves the last published version until you publish again.";
    case "published":
      return "Published: the site serves exactly this text.";
  }
}
