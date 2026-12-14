// The frontmatter of each kind of vault note and the media sidecar
// (docs/vault-content.md). A note that does not match is skipped whole and
// logged: the site never draws half a record.

import { z } from "zod";

/** `"[[name]]"`, as Obsidian writes a link property. */
const LINK = /^\[\[([^[\]|#]+)(?:#[^[\]|]*)?(?:\|[^[\]]*)?\]\]$/;

/** The note or file name a link property names. */
export function linkTarget(value: string): string {
  const name = LINK.exec(value.trim())?.[1] ?? "";
  return (name.split("/").pop() ?? "").replace(/\.md$/i, "").trim();
}

const link = z.string().regex(LINK, 'a link written as "[[name]]"');
const text = z
  .string()
  .nullish()
  .transform((value) => value ?? null);
/** Text a person may type as a number in Obsidian (a year). */
const looseText = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) =>
    value === null || value === undefined ? null : String(value),
  );
const list = z
  .array(z.union([z.string(), z.number()]).transform(String))
  .nullish()
  .transform((value) => value ?? []);
const flag = z
  .boolean()
  .nullish()
  .transform((value) => value === true);
const order = z
  .number()
  .nullish()
  .transform((value) => value ?? Number.MAX_SAFE_INTEGER);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}/, "a date, YYYY-MM-DD");
const month = z.string().regex(/^\d{4}-\d{2}$/, "a month, YYYY-MM");

/** What every published note has. `publish` is the property notes used
 * before publish snapshots (docs/vault-content.md); it is ignored. */
const note = {
  publish: z.boolean().optional(),
  slug: z
    .string()
    .regex(/^[A-Za-z0-9][\w.-]*$/, "a slug: letters, digits and dashes"),
  /** The Payload id it was migrated from, for the admin's edit links. */
  payloadId: z.number().int().nullish(),
};

export const PostSchema = z.object({
  ...note,
  title: z.string().min(1),
  description: text,
  publishedAt: day,
  /** The day it was last edited; shown when later than publishedAt. */
  updatedAt: text,
  unlisted: flag,
  tags: list,
  cover: link.nullish(),
});

export const CV_KINDS = [
  "experience",
  "project",
  "education",
  "certification",
  "honor",
] as const;

export const CVEntrySchema = z.object({
  ...note,
  kind: z.enum(CV_KINDS),
  name: z.string().min(1),
  short: text,
  tagline: text,
  blurb: text,
  role: text,
  area: text,
  org: text,
  orgShort: text,
  employmentType: text,
  category: text,
  status: text,
  location: text,
  startDate: month,
  endDate: month.nullish(),
  grade: looseText,
  gradeNote: text,
  association: text,
  url: text,
  repo: text,
  demoVideo: text,
  logo: link.nullish(),
  logoSize: z.number().nullish(),
  image: link.nullish(),
  cover: link.nullish(),
  featured: flag,
  hidden: flag,
  /** What the entry used or taught: shown under its page, counted in the
   * database's "Skills I use most". Obsidian rejects tags with spaces, so
   * this replaced `tags`, which is still read (after these). */
  skills: list,
  tags: list,
  bullets: list,
  activities: list,
  related: z
    .array(link)
    .nullish()
    .transform((value) => value ?? []),
});

export const CVSkillSchema = z.object({
  ...note,
  label: z.string().min(1),
  items: list,
  order,
});

/** `"<number> | <title>"`, or just the title. */
const episode = z.string().transform((value) => {
  const at = value.indexOf(" | ");
  return at < 0
    ? { number: null, title: value.trim() }
    : {
        number: value.slice(0, at).trim() || null,
        title: value.slice(at + 3).trim(),
      };
});

export const FaveSchema = z.object({
  ...note,
  kind: z.string().min(1),
  title: z.string().min(1),
  creator: text,
  year: looseText,
  rating: z.number().min(0).max(5).nullish(),
  url: text,
  image: link.nullish(),
  icon: text,
  comment: text,
  tmdbId: z.number().int().nullish(),
  categories: list,
  favoriteEpisodes: z
    .array(episode)
    .nullish()
    .transform((value) => value ?? []),
  hidden: flag,
  order,
});

export const UseSchema = z.object({
  ...note,
  name: z.string().min(1),
  parent: link.nullish(),
  section: text,
  subsection: text,
  url: text,
  description: text,
  logo: link.nullish(),
  referral: flag,
  hidden: flag,
  order,
});

export const SocialSchema = z.object({
  ...note,
  label: z.string().min(1),
  handle: z.string(),
  url: z.string(),
  logo: link.nullish(),
  primary: flag,
  order,
});

/** site/pages/home.md (the bio) and site/pages/about.md. */
export const PageSchema = z.object({
  publish: z.boolean().optional(),
  title: text,
  image: link.nullish(),
});

export type PostData = z.infer<typeof PostSchema>;
export type CVEntryData = z.infer<typeof CVEntrySchema>;
export type CVSkillData = z.infer<typeof CVSkillSchema>;
export type FaveData = z.infer<typeof FaveSchema>;
export type UseData = z.infer<typeof UseSchema>;
export type SocialData = z.infer<typeof SocialSchema>;
export type PageData = z.infer<typeof PageSchema>;

/** One file in site/assets, in site/assets/media.json. */
export const MediaFileSchema = z.object({
  /** The `/media/<id>` id, kept from Payload. */
  id: z.number().int().positive(),
  /** Its name in site/assets: what embeds and link properties use. */
  file: z
    .string()
    .regex(/^[^/\\[\]|#^]+$/, "a file name with no folders or [ ] | # ^"),
  mimeType: z.string().min(1),
  alt: text,
  contrast: z
    .enum(["white", "black", "monochrome"])
    .nullish()
    .transform((v) => v ?? null),
  /** The id of the logo to show on dark pages. */
  darkVariant: z
    .number()
    .int()
    .nullish()
    .transform((v) => v ?? null),
  /** "Logos" for logos, "Faves" for covers. */
  folder: text,
  /** The old Directus UUID; /media/<uuid> redirects to /media/<id>. */
  directusId: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      "a UUID",
    )
    .nullish()
    .transform((v) => v ?? null),
  width: z.number().nullish(),
  height: z.number().nullish(),
});

export const MediaIndexSchema = z.object({
  version: z.literal(1),
  files: z.array(z.unknown()),
});

export type MediaFile = z.infer<typeof MediaFileSchema>;

/** The folders under site/ and the schema of each one's notes. */
export const FOLDERS = {
  posts: PostSchema,
  cv: CVEntrySchema,
  "cv-skills": CVSkillSchema,
  faves: FaveSchema,
  uses: UseSchema,
  socials: SocialSchema,
  pages: PageSchema,
} as const;

export type Folder = keyof typeof FOLDERS;

function isFolder(name: string): name is Folder {
  return Object.hasOwn(FOLDERS, name);
}

/** The folder of a note by its path under site/ (`cv/projects/ark.md` is
 * `cv`), or undefined when it is not a note the site reads: outside the
 * folders, not Markdown, or under a segment starting with `.`. */
export function folderOf(path: string): Folder | undefined {
  const parts = path.split("/");
  if (parts.length < 2 || !path.endsWith(".md")) return undefined;
  if (parts.some((part) => part.startsWith("."))) return undefined;
  const folder = parts[0] ?? "";
  return isFolder(folder) ? folder : undefined;
}

/** A failed parse as `field: problem` lines, as the site logs them. */
export function issuesOf(error: z.ZodError): string[] {
  return error.issues.map(
    (issue) => `${issue.path.join(".") || "(note)"}: ${issue.message}`,
  );
}
