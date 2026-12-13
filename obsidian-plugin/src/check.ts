// Whether a note under site/ will be served, by the site's own rule
// (docs/vault-content.md, "The publish rule"): the same frontmatter split,
// YAML parser and zod schemas the site reads the snapshot with.

import { parse } from "yaml";

import { splitFrontmatter } from "../../src/lib/vault/conventions";
import {
  FOLDERS,
  folderOf,
  issuesOf,
  type Folder,
} from "../../src/lib/vault/schemas";

/** The folder in the vault that the exporter copies. */
export const SITE_ROOT = "site";

export type NoteState =
  /** Not a note the site reads (outside site/ or its folders). */
  | "outside"
  /** `publish` is not `true`: never served. */
  | "draft"
  /** Published and valid: served. */
  | "published"
  /** `publish: true` but the frontmatter fails: skipped whole. */
  | "invalid";

export interface NoteCheck {
  state: NoteState;
  folder?: Folder;
  /** `field: problem` lines; for a draft, what would fail once published. */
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

export function checkNote(vaultPath: string, source: string): NoteCheck {
  const path = sitePath(vaultPath);
  const folder = path === undefined ? undefined : folderOf(path);
  if (!folder) return { state: "outside", issues: [] };
  const { yaml } = splitFrontmatter(source);
  let data: unknown;
  try {
    data = yaml ? parse(yaml) : undefined;
  } catch (error) {
    return {
      state: "invalid",
      folder,
      issues: [`(frontmatter): not YAML, ${String(error).split("\n")[0]}`],
    };
  }
  const fields = data instanceof Object ? data : {};
  const published = "publish" in fields && fields.publish === true;
  const result = FOLDERS[folder].safeParse({ ...fields, publish: true });
  const issues = result.success ? [] : issuesOf(result.error);
  if (!published) return { state: "draft", folder, issues };
  return { state: issues.length ? "invalid" : "published", folder, issues };
}

/** What a check means for the site, in one sentence. */
export function explain(check: NoteCheck): string {
  switch (check.state) {
    case "outside":
      return "Not a site note: only notes in site/<folder>/ are read.";
    case "draft":
      return check.issues.length
        ? "Draft (publish is not true). Once published it would still be skipped until these are fixed."
        : "Draft (publish is not true): never served, linked or searched.";
    case "invalid":
      return "publish is true, but the frontmatter does not match its folder's schema, so the site skips this note whole: it is not served.";
    case "published":
      return "Published: served on rgo.pt after the next export.";
  }
}
