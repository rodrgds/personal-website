// CV entries live in one Directus collection, `cv_entries`, with a `kind`
// per row. This maps each row back to the per-kind shapes the CV code (the
// timeline, entry pages, the Typst PDF) already understands.

import type {
  CertificationData,
  CVCollectionEntry,
  CVSkillGroup,
  EducationData,
  ExperienceData,
  HonorData,
  ProjectData,
} from "../../cv/types";
import { isJsonString, type JsonObject, type JsonValue } from "../json";
import { getPersonalDataDirectus } from "../personal-data/directus";
import { cachedLoader, isTrue, type DirectusBoolean } from "./content";

export const CV_KINDS = [
  "experience",
  "project",
  "education",
  "certification",
  "honor",
] as const;

export type CVKind = (typeof CV_KINDS)[number];

export interface CVEntryRow extends JsonObject {
  id: string;
  kind: string;
  name: string;
  short: string | null;
  tagline: string | null;
  blurb: string | null;
  role: string | null;
  area: string | null;
  org: string | null;
  org_short: string | null;
  employment_type: string | null;
  category: string | null;
  status: string | null;
  location: string | null;
  start_date: string;
  end_date: string | null;
  grade: string | null;
  grade_note: string | null;
  association: string | null;
  url: string | null;
  repo: string | null;
  demo_video: string | null;
  logo: string | null;
  logo_size: number | null;
  image: string | null;
  cover: string | null;
  featured: DirectusBoolean;
  tags: string[] | null;
  bullets: string[] | null;
  activities: string[] | null;
  related: string[] | null;
  body: string | null;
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

const list = (value: string[] | null | undefined): string[] =>
  Array.isArray(value) ? value.filter(isJsonString) : [];

const optList = (value: string[] | null | undefined): string[] | undefined =>
  list(value).length > 0 ? list(value) : undefined;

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
    tags: list(row.tags),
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
          body,
          data: {
            ...base,
            company: row.name,
            role: row.role ?? "",
            orgShort: opt(row.org_short),
            type: oneOf(EMPLOYMENT, row.employment_type, "full-time"),
            location: row.location ?? "",
            startDate: row.start_date,
            endDate: opt(row.end_date),
            url: opt(row.url),
            featured: isTrue(row.featured),
          },
        });
        break;
      case "project":
        grouped.projects.push({
          id: row.id,
          body,
          data: {
            ...base,
            name: row.name,
            tagline: opt(row.tagline),
            cover: opt(row.cover),
            startDate: row.start_date,
            endDate: opt(row.end_date),
            url: opt(row.url),
            repo: opt(row.repo),
            demoVideo: opt(row.demo_video),
            logoSize: row.logo_size ?? undefined,
            category: row.category === "university" ? "university" : "personal",
            featured: isTrue(row.featured),
            status: oneOf(STATUS, row.status, "active"),
            cvRole: opt(row.role),
          },
        });
        break;
      case "education":
        grouped.education.push({
          id: row.id,
          body,
          data: {
            ...base,
            institution: row.name,
            degree: row.role ?? "",
            area: row.area ?? "",
            location: row.location ?? "",
            startDate: row.start_date,
            endDate: opt(row.end_date),
            grade: opt(row.grade),
            gradeNote: opt(row.grade_note),
            url: opt(row.url),
            activities: list(row.activities),
          },
        });
        break;
      case "certification":
        grouped.certifications.push({
          id: row.id,
          body,
          data: {
            ...base,
            name: row.name,
            issuer: row.org ?? "",
            orgShort: opt(row.org_short),
            issueDate: row.start_date,
            expiryDate: opt(row.end_date),
            credentialUrl: opt(row.url),
          },
        });
        break;
      case "honor":
        grouped.honors.push({
          id: row.id,
          body,
          data: {
            ...base,
            title: row.name,
            issuer: row.org ?? "",
            orgShort: opt(row.org_short),
            date: row.start_date,
            association: opt(row.association),
            url: opt(row.url),
          },
        });
        break;
    }
  }
  return grouped;
}

/** Every CV entry not hidden, as Directus has it. */
export const getCVEntryRows = cachedLoader("cv_entries", () =>
  getPersonalDataDirectus().readAll<CVEntryRow>("cv_entries", {
    fields: ["*"],
    filter: { hidden: { _neq: true } },
    limit: 500,
  }),
);

interface CVSkillRow extends JsonObject {
  label: string | null;
  items: JsonValue;
}

/** The CV's Skills lines, from `cv_skills` in their dragged order. */
export const getCVSkills = cachedLoader(
  "cv_skills",
  async (): Promise<CVSkillGroup[]> =>
    (
      await getPersonalDataDirectus().readAll<CVSkillRow>("cv_skills", {
        fields: ["label", "items"],
        sort: ["sort"],
        limit: 100,
      })
    )
      .map((row) => ({
        label: row.label?.trim() ?? "",
        items: Array.isArray(row.items) ? row.items.filter(isJsonString) : [],
      }))
      .filter((group) => group.label && group.items.length > 0),
);

export async function getCVEntriesByKind(): Promise<CVEntriesByKind> {
  return groupCVRows(await getCVEntryRows());
}
