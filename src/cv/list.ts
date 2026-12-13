// The /cv list: one row per entry, read from Payload. /cv shows them
// newest first under the year each started, and each entry page links to
// the ones before and after it in that order.
import { getCVEntryRows, type CVEntryRow } from "../lib/cms/cv";

const KIND_NAMES = new Map([
  ["experience", "Work"],
  ["education", "Education"],
  ["honor", "Award"],
]);

function toRow(row: CVEntryRow): CVRow {
  const kind =
    row.kind === "project"
      ? row.category === "university"
        ? "University project"
        : "Project"
      : (KIND_NAMES.get(row.kind) ?? "Course");
  const subtitle =
    row.kind === "experience"
      ? row.name
      : row.kind === "project"
        ? (row.blurb ?? row.tagline ?? row.role)
        : row.kind === "education"
          ? row.role && row.area
            ? `${row.role} in ${row.area}`
            : null
          : row.org;
  const oneDate = row.kind === "honor" || row.kind === "certification";
  return {
    kind,
    id: row.id,
    cmsId: row.cmsId,
    notePath: row.notePath,
    title: (row.kind === "experience" ? row.role : row.name) ?? "",
    subtitle: subtitle || null,
    startDate: row.startDate,
    endDate: oneDate ? null : (row.endDate ?? "now"),
    featured: row.featured,
    logo: row.logo,
  };
}

export interface CVRow {
  /** Work, Project, University project, Education, Award or Course. */
  kind: string;
  /** The slug, as in /cv/<id>. */
  id: string;
  /** The Payload document id, for edit links. */
  cmsId: number;
  /** The vault note, for edit links; unset with Payload. */
  notePath?: string;
  title: string;
  subtitle: string | null;
  /** YYYY-MM. */
  startDate: string;
  /** YYYY-MM, "now" for one still going, null for a single date. */
  endDate: string | null;
  featured: boolean;
  /** Payload media id of the logo. */
  logo: string | null;
}

/** Every entry, newest first (by start date, then title). */
export async function getCVRows(): Promise<CVRow[]> {
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return (await getCVEntryRows())
    .map((entry) => ({ start: entry.startDate, row: toRow(entry) }))
    .sort((a, b) => order(b.start, a.start) || order(a.row.title, b.row.title))
    .map(({ row }) => row);
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "2026-11" as "Nov 2026", or just "Nov" when `inYear` is 2026 already. */
export function monthName(date: string, inYear?: string): string {
  const [year, month] = date.split("-");
  const name = MONTHS[Number(month) - 1];
  if (!name) return year ?? date;
  return year === inYear ? name : `${name} ${year}`;
}

/** When an entry ended: "present", a month, or null for a one-off. */
export function cvEnd(row: CVRow, inYear?: string): string | null {
  if (!row.endDate || row.endDate === row.startDate) return null;
  return row.endDate === "now" ? "present" : monthName(row.endDate, inYear);
}
