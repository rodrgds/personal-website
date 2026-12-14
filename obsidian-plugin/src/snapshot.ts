// Publish snapshots: publishing a note writes its text beside it, and the
// site serves that text while the note exists (docs/vault-content.md,
// "Publishing"). Pure helpers: paths, the file's format, and the state.

import { z } from "zod";

const ROOT = "site/";
const NOTE_END = ".md";
const SNAPSHOT_END = ".published.json";

/** Notes under site/ that are never pages. */
function isPageNote(path: string): boolean {
  return (
    path.startsWith(ROOT) &&
    path.endsWith(NOTE_END) &&
    !path.startsWith(`${ROOT}assets/`) &&
    !path.startsWith(`${ROOT}bases/`)
  );
}

/** `site/<dir>/<name>.published.json` for the note `site/<dir>/<name>.md`;
 * undefined for anything else. */
export function snapshotPath(notePath: string): string | undefined {
  return isPageNote(notePath)
    ? `${notePath.slice(0, -NOTE_END.length)}${SNAPSHOT_END}`
    : undefined;
}

/** The note a snapshot belongs to; undefined for any other path. */
export function notePathOf(path: string): string | undefined {
  if (!path.startsWith(ROOT) || !path.endsWith(SNAPSHOT_END)) return undefined;
  const note = `${path.slice(0, -SNAPSHOT_END.length)}${NOTE_END}`;
  return isPageNote(note) ? note : undefined;
}

const SnapshotSchema = z.object({
  version: z.literal(1),
  publishedAt: z.string().min(1),
  text: z.string(),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;

/** The snapshot file's content for `text`. */
export function serializeSnapshot(text: string, now = new Date()): string {
  const snapshot: Snapshot = {
    version: 1,
    publishedAt: now.toISOString(),
    text,
  };
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}

/** The snapshot in `raw`; undefined when it is not valid JSON of that shape. */
export function parseSnapshot(raw: string): Snapshot | undefined {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const result = SnapshotSchema.safeParse(json);
  return result.success ? result.data : undefined;
}

/** Local time as `YYYY-MM-DDTHH:mm`, the value of the `published` property. */
export function localStamp(date = new Date()): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Not on the site, live and current, or live with a newer note. */
export type Publication = "draft" | "published" | "changed";

/** `snapshotText` is the text on the site; undefined when there is none. */
export function publication(
  noteText: string,
  snapshotText: string | undefined,
): Publication {
  if (snapshotText === undefined) return "draft";
  return snapshotText === noteText ? "published" : "changed";
}
