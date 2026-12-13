// Picking a logo by typing part of its name: a small fuzzy match over file
// names and alt text, best first.

export interface LogoChoice {
  file: string;
  alt: string;
}

/** How well `query` matches `text`: higher is better, -1 for no match.
 * Prefixes beat word starts, which beat letters in order. */
export function score(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  if (t.startsWith(q)) return 1000 - t.length;
  const word = t.search(
    new RegExp(`(^|[^a-z0-9])${q.replace(/[^a-z0-9]/g, "\\$&")}`),
  );
  if (word >= 0) return 800 - word - t.length;
  const at = t.indexOf(q);
  if (at >= 0) return 600 - at - t.length;
  let from = 0;
  let gaps = 0;
  for (const char of q) {
    const found = t.indexOf(char, from);
    if (found < 0) return -1;
    gaps += found - from;
    from = found + 1;
  }
  return 400 - gaps * 5 - t.length;
}

function stem(file: string): string {
  return file.replace(/\.[^.]+$/, "");
}

/** Logos matching `query`, best first, at most `limit`. */
export function rankLogos(
  query: string,
  logos: LogoChoice[],
  limit = 30,
): LogoChoice[] {
  return logos
    .map((logo) => ({
      logo,
      score: Math.max(
        score(query, stem(logo.file)),
        score(query, logo.alt) - 50,
      ),
    }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.logo.file.localeCompare(b.logo.file))
    .slice(0, limit)
    .map((entry) => entry.logo);
}

/** The `:query` being typed before the cursor, or undefined. A colon
 * starts one only at the start of a line or after a space or bracket, so
 * times and URLs do not open the list. */
export function logoQuery(
  before: string,
): { query: string; start: number } | undefined {
  const match = /(^|[\s([])(:)([\w.-]{1,40})$/.exec(before);
  if (!match) return undefined;
  return {
    query: match[3] ?? "",
    start: before.length - (match[3]?.length ?? 0) - 1,
  };
}
