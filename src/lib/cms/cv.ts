// CV entries live in one Payload collection, `cv-entries`, with a `kind`
// per document. This maps each one back to the per-kind shapes the CV code
// (the timeline, entry pages, the Typst PDF) already understands.

import type {
  CertificationData,
  CVCollectionEntry,
  CVSkillGroup,
  EducationData,
  ExperienceData,
  HonorData,
  ProjectData,
} from "../../cv/types";
import type {
  CvEntry as CVEntryDoc,
  CvSkill as CVSkillDoc,
} from "../../../cms/src/payload-types";
import { isJsonString } from "../json";
import { getStore } from "../personal-data/store";
import { cachedLoader } from "./cache";
import { relationId, texts } from "./values";
import { richTextOf, type RichText } from "./richtext";
import { vaultCVEntryRows, vaultCVSkills } from "../vault/loaders";
import { isVault } from "../vault/store";

export const CV_KINDS = [
  "experience",
  "project",
  "education",
  "certification",
  "honor",
] as const;

export type CVKind = (typeof CV_KINDS)[number];

/** A CV entry as the site reads it: relations as ids, lists as strings. */
export interface CVEntryRow {
  /** The slug, as in /cv/<id>. */
  id: string;
  /** The Payload document id, for edit links. */
  cmsId: number;
  /** The vault note it was read from (`site/posts/x.md`), for edit links;
   * unset with Payload. */
  notePath?: string;
  kind: string;
  name: string;
  short: string | null;
  tagline: string | null;
  blurb: string | null;
  role: string | null;
  area: string | null;
  org: string | null;
  orgShort: string | null;
  employmentType: string | null;
  category: string | null;
  status: string | null;
  location: string | null;
  /** YYYY-MM. */
  startDate: string;
  /** YYYY-MM; null while it is still going. */
  endDate: string | null;
  grade: string | null;
  gradeNote: string | null;
  association: string | null;
  url: string | null;
  repo: string | null;
  demoVideo: string | null;
  /** Payload media ids. */
  logo: string | null;
  logoSize: number | null;
  image: string | null;
  cover: string | null;
  featured: boolean;
  tags: string[];
  bullets: string[];
  activities: string[];
  /** Slugs of the related entries. */
  related: string[];
  body: RichText | null;
}

/** YYYY-MM of a Payload date (stored in UTC at midnight or noon). */
const monthOf = (value: string | null | undefined): string | null =>
  value ? value.slice(0, 7) : null;

function toRow(doc: CVEntryDoc, slugs: Map<string, string>): CVEntryRow {
  const related = Array.isArray(doc.related) ? doc.related : [];
  return {
    id: doc.slug || `draft-${doc.id}`,
    cmsId: doc.id,
    kind: doc.kind,
    name: doc.name,
    short: doc.short ?? null,
    tagline: doc.tagline ?? null,
    blurb: doc.blurb ?? null,
    role: doc.role ?? null,
    area: doc.area ?? null,
    org: doc.org ?? null,
    orgShort: doc.orgShort ?? null,
    employmentType: doc.employmentType ?? null,
    category: doc.category ?? null,
    status: doc.status ?? null,
    location: doc.location ?? null,
    startDate: monthOf(doc.startDate) ?? "",
    endDate: monthOf(doc.endDate),
    grade: doc.grade ?? null,
    gradeNote: doc.gradeNote ?? null,
    association: doc.association ?? null,
    url: doc.url ?? null,
    repo: doc.repo ?? null,
    demoVideo: doc.demoVideo ?? null,
    logo: relationId(doc.logo),
    logoSize: doc.logoSize ?? null,
    image: relationId(doc.image),
    cover: relationId(doc.cover),
    featured: doc.featured === true,
    tags: Array.isArray(doc.tags) ? doc.tags.filter(isJsonString) : [],
    bullets: texts(doc.bullets),
    activities: texts(doc.activities),
    related: related.flatMap((item) => slugs.get(relationId(item) ?? "") ?? []),
    body: richTextOf(doc.body),
  };
}

export interface CVEntriesByKind {
  experience: CVCollectionEntry<ExperienceData>[];
  projects: CVCollectionEntry<ProjectData>[];
  education: CVCollectionEntry<EducationData>[];
  certifications: CVCollectionEntry<CertificationData>[];
  honors: CVCollectionEntry<HonorData>[];
}

const opt = (value: string | null | undefined): string | undefined =>
  value?.trim() ? value : undefined;

const optList = (value: string[]): string[] | undefined =>
  value.length > 0 ? value : undefined;

const EMPLOYMENT = [
  "full-time",
  "part-time",
  "internship",
  "contract",
  "self-employed",
  "volunteer",
] as const;
const STATUS = ["active", "archived", "wip", "paused"] as const;

function oneOf<T extends string>(
  values: readonly T[],
  value: string | null,
  fallback: T,
): T {
  return values.find((entry) => entry === value) ?? fallback;
}

function common(row: CVEntryRow) {
  return {
    short: opt(row.short),
    logo: opt(row.logo),
    image: opt(row.image),
    tags: row.tags,
    bullets: optList(row.bullets),
    related: optList(row.related),
  };
}

function groupCVRows(rows: CVEntryRow[]): CVEntriesByKind {
  const grouped: CVEntriesByKind = {
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    honors: [],
  };
  for (const row of rows) {
    const body = row.body ?? undefined;
    const base = common(row);
    switch (row.kind) {
      case "experience":
        grouped.experience.push({
          id: row.id,
          cmsId: row.cmsId,
          notePath: row.notePath,
          body,
          data: {
            ...base,
            company: row.name,
            role: row.role ?? "",
            orgShort: opt(row.orgShort),
            type: oneOf(EMPLOYMENT, row.employmentType, "full-time"),
            location: row.location ?? "",
            startDate: row.startDate,
            endDate: opt(row.endDate),
            url: opt(row.url),
            featured: row.featured,
          },
        });
        break;
      case "project":
        grouped.projects.push({
          id: row.id,
          cmsId: row.cmsId,
          notePath: row.notePath,
          body,
          data: {
            ...base,
            name: row.name,
            tagline: opt(row.tagline),
            cover: opt(row.cover),
            startDate: row.startDate,
            endDate: opt(row.endDate),
            url: opt(row.url),
            repo: opt(row.repo),
            demoVideo: opt(row.demoVideo),
            logoSize: row.logoSize ?? undefined,
            category: row.category === "university" ? "university" : "personal",
            featured: row.featured,
            status: oneOf(STATUS, row.status, "active"),
            cvRole: opt(row.role),
          },
        });
        break;
      case "education":
        grouped.education.push({
          id: row.id,
          cmsId: row.cmsId,
          notePath: row.notePath,
          body,
          data: {
            ...base,
            institution: row.name,
            degree: row.role ?? "",
            area: row.area ?? "",
            location: row.location ?? "",
            startDate: row.startDate,
            endDate: opt(row.endDate),
            grade: opt(row.grade),
            gradeNote: opt(row.gradeNote),
            url: opt(row.url),
            activities: row.activities,
          },
        });
        break;
      case "certification":
        grouped.certifications.push({
          id: row.id,
          cmsId: row.cmsId,
          notePath: row.notePath,
          body,
          data: {
            ...base,
            name: row.name,
            issuer: row.org ?? "",
            orgShort: opt(row.orgShort),
            issueDate: row.startDate,
            expiryDate: opt(row.endDate),
            credentialUrl: opt(row.url),
          },
        });
        break;
      case "honor":
        grouped.honors.push({
          id: row.id,
          cmsId: row.cmsId,
          notePath: row.notePath,
          body,
          data: {
            ...base,
            title: row.name,
            issuer: row.org ?? "",
            orgShort: opt(row.orgShort),
            date: row.startDate,
            association: opt(row.association),
            url: opt(row.url),
          },
        });
        break;
    }
  }
  return grouped;
}

/** Published CV entries, as their documents. Hidden ones are kept here, so
 * a relation to one still resolves to its slug. */
const getPublishedDocs = cachedLoader("cv_entries", async () => {
  const docs = await getStore().readAll<CVEntryDoc>("cv-entries", {
    filter: { _status: { _eq: "published" } },
    depth: 1,
    limit: 500,
  });
  return {
    docs,
    slugs: new Map(docs.map((doc) => [String(doc.id), doc.slug])),
  };
});

/** Every published CV entry not hidden. */
export async function getCVEntryRows(): Promise<CVEntryRow[]> {
  if (isVault()) return vaultCVEntryRows();
  const { docs, slugs } = await getPublishedDocs();
  return docs
    .filter((doc) => doc.hidden !== true)
    .map((doc) => toRow(doc, slugs));
}

/** A CV entry's latest draft by Payload id, for a preview; never cached. */
export async function getDraftCVRow(
  cmsId: number,
): Promise<CVEntryRow | undefined> {
  // The vault serves published notes only.
  if (isVault()) return undefined;
  const [[doc], { slugs }] = await Promise.all([
    getStore().readAll<CVEntryDoc>("cv-entries", {
      filter: { id: { _eq: cmsId } },
      draft: true,
      depth: 1,
      limit: 1,
    }),
    getPublishedDocs(),
  ]);
  return doc ? toRow(doc, slugs) : undefined;
}

/** The CV's Skills lines, from `cv-skills` in their dragged order. */
export function getCVSkills(): Promise<CVSkillGroup[]> {
  return isVault() ? vaultCVSkills() : payloadCVSkills();
}

const payloadCVSkills = cachedLoader(
  "cv_skills",
  async (): Promise<CVSkillGroup[]> =>
    (
      await getStore().readAll<CVSkillDoc>("cv-skills", {
        fields: ["label", "items"],
        sort: ["_order"],
        limit: 100,
      })
    )
      .map((doc) => ({
        label: doc.label?.trim() ?? "",
        items: texts(doc.items),
      }))
      .filter((group) => group.label && group.items.length > 0),
);

/** The entries by kind; a previewed draft takes its published copy's
 * place, or joins them when it has none. */
export async function getCVEntriesByKind(
  draft?: CVEntryRow,
): Promise<CVEntriesByKind> {
  const rows = (await getCVEntryRows()).filter(
    (row) => row.cmsId !== draft?.cmsId,
  );
  return groupCVRows(draft ? [...rows, draft] : rows);
}
