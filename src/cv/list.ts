// The /cv list: one query over the public database (src/lib/db), one row
// per entry. /cv shows them newest first under the year each started, and
// each entry page links to the ones before and after it in that order.
import { queryPublicDatabase, textOf } from "../lib/db/server";

export const CV_SQL = `SELECT
  CASE kind
    WHEN 'experience' THEN 'Work'
    WHEN 'project' THEN iif(category = 'university', 'University project', 'Project')
    WHEN 'education' THEN 'Education'
    WHEN 'honor' THEN 'Award'
    ELSE 'Course'
  END AS kind,
  id,
  iif(kind = 'experience', role, name) AS title,
  CASE kind
    WHEN 'experience' THEN name
    WHEN 'project' THEN coalesce(blurb, tagline, role)
    WHEN 'education' THEN role || ' in ' || area
    ELSE org
  END AS subtitle,
  start_date,
  iif(kind IN ('honor', 'certification'), NULL, coalesce(end_date, 'now')) AS end_date,
  featured,
  logo_url
FROM cv
ORDER BY start_date DESC, title`;

export interface CVRow {
  /** Work, Project, University project, Education, Award or Course. */
  kind: string;
  id: string;
  title: string;
  subtitle: string | null;
  /** YYYY-MM. */
  startDate: string;
  /** YYYY-MM, "now" for one still going, null for a single date. */
  endDate: string | null;
  featured: boolean;
  logo: string | null;
}

/** Every entry, newest first. */
export async function getCVRows(): Promise<CVRow[]> {
  return (await queryPublicDatabase(CV_SQL)).map((row) => ({
    kind: textOf(row.kind) ?? "",
    id: textOf(row.id) ?? "",
    title: textOf(row.title) ?? "",
    subtitle: textOf(row.subtitle),
    startDate: (textOf(row.start_date) ?? "").slice(0, 7),
    endDate: textOf(row.end_date)?.slice(0, 7) ?? null,
    featured: row.featured === 1,
    logo: textOf(row.logo_url),
  }));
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
