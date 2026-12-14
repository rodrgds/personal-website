// Text edits for scripts/vault-drafts-migrate.ts: the `publish` property
// becomes a `published` date plus a snapshot, in the frontmatter's own text
// so the rest of the file stays byte for byte.

const FRONTMATTER = /^(---\r?\n)([\s\S]*?)(\r?\n---)/;
const PUBLISH = /^publish:[ \t]*(.*?)[ \t]*(#.*)?$/;

export interface NoteMigration {
  text: string;
  /** `publish: true` was there: the note needs a snapshot. */
  publish: boolean;
}

/** The note without its `publish` line; with `publish: true`, a
 * `published: <stamp>` line takes its place. Undefined when it has none. */
export function migrateNote(
  source: string,
  stamp: string,
): NoteMigration | undefined {
  const bom = source.startsWith("﻿") ? "﻿" : "";
  const text = source.slice(bom.length);
  const match = FRONTMATTER.exec(text);
  if (!match) return undefined;
  const lines = (match[2] ?? "").split(/\r?\n/);
  const at = lines.findIndex((line) => PUBLISH.test(line));
  if (at < 0) return undefined;
  const value = PUBLISH.exec(lines[at] ?? "")?.[1];
  const publish = value === "true";
  const eol = match[2]?.includes("\r\n") ? "\r\n" : "\n";
  const hasDate = lines.some((line) => line.startsWith("published:"));
  if (publish && !hasDate) lines[at] = `published: ${stamp}`;
  else lines.splice(at, 1);
  const frontmatter = `${match[1]}${lines.join(eol)}${match[3]}`;
  return {
    text: `${bom}${frontmatter}${text.slice(match[0].length)}`,
    publish,
  };
}

/** A Bases file with `publish` filters, formulas and columns reading
 * `published` (set: published, unset: draft). */
export function migrateBase(source: string): string {
  return source
    .replace(/\bpublish == true\b/g, "published")
    .replace(/\bpublish != true\b/g, "!published")
    .replace(/(^\s*- )publish$/gm, "$1published");
}
