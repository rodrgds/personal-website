// The charts on /stats: most of the old /db examples, run on the server
// against the public database. Only each chart's result rows reach the
// browser, never the tables behind them. The synced data (music, health,
// training, TV, weather, code) stops at the start of the week, and the charts
// are worked out once a week, so checking the page often tells nobody what
// I did today. Directus keeps everything. Add a chart by its example's label
// in src/lib/db/client/presets.ts, with the size of its tile.
import { createHash } from "node:crypto";
import type { SqlValue } from "sql.js";

import { registerFunctions } from "./db/client/functions";
import { COMMANDS, parsePipeline } from "./db/client/pipeline";
import type { Stage } from "./db/client/pipeline";
import { PRESETS } from "./db/client/presets";
import { buildPublicDatabase, sql } from "./db/export";
import { readCache, writeCache } from "./disk-cache";

/** How much of a row a chart takes: a third, half, two thirds or all of it. */
export type TileSize = "s" | "m" | "l" | "w";

interface StatTile {
  /** The example's label in presets.ts, shown as the tile's title. */
  label: string;
  size: TileSize;
  /** A short line under the title, only where the title needs one. */
  note?: string;
  /** A bar list or table shows as many rows as fit beside the row's tallest. */
  fill?: boolean;
}

/** Tiles one above the other in a column `size` wide. */
interface StatStack {
  size: TileSize;
  stack: StatTile[];
}

/** Charts that stretch to any height: on axes, and treemaps. */
const GROWS = new Set([
  "LINE",
  "SCATTER",
  "HISTOGRAM",
  "COLUMNS",
  "STREAM",
  "TREEMAP",
]);

// Laid out on six tracks. Each row pairs charts of a set height (bars,
// tables, venns, calendars, the body map) with charts that stretch to fill
// the row (lines, scatters, columns, streams, histograms, treemaps), so no
// tile is left with a gap under it. In a stack only the charts that stretch
// take up the extra height.
export const STAT_GROUPS: Array<{
  title: string;
  charts: Array<StatTile | StatStack>;
}> = [
  {
    title: "This year",
    charts: [
      { label: "This year so far", size: "s" },
      {
        label: "Most intense days",
        size: "l",
        note: "Most code, gym, steps and music in one day.",
      },
    ],
  },
  {
    title: "Music",
    charts: [
      { label: "Songs per month", size: "l" },
      { label: "Top artists this year", size: "s", note: "Last 365 days." },
      { label: "Most played songs ever", size: "m" },
      { label: "Top albums of all time", size: "m" },
      {
        label: "Artists, packed",
        size: "s",
        note: "My 40 most played artists.",
      },
      { label: "Music by hour", size: "s", note: "UTC." },
      { label: "Genres I play", size: "s" },
      { label: "Genres over the years", size: "l" },
      { label: "Where the artists are from", size: "s" },
      { label: "When I listen", size: "l", note: "By weekday and hour, UTC." },
      {
        label: "Artists I kept",
        size: "s",
        note: "Artists with 10+ plays in each year.",
      },
      { label: "Top artist each year", size: "s" },
      {
        label: "When my songs came out",
        size: "s",
        note: "Plays by release decade.",
      },
      {
        label: "What I lift to",
        size: "s",
        note: "Genres at the gym vs the rest of the time.",
      },
      {
        label: "One-hit wonders",
        size: "m",
        note: "50+ plays, nearly all of one song.",
      },
      {
        label: "2-week song obsessions",
        size: "m",
        note: "Most plays inside any two weeks.",
        fill: true,
      },
    ],
  },
  {
    title: "Gym",
    charts: [
      { label: "Gym calendar", size: "l", note: "Minutes trained each day." },
      {
        label: "How long workouts take",
        size: "s",
        note: "Minutes per session.",
      },
      {
        label: "Muscles trained (30 days)",
        size: "s",
        note: "Working sets per muscle.",
      },
      {
        label: "Every lift, getting stronger",
        size: "l",
        note: "Each session's best, as % of that lift's first two weeks.",
      },
      {
        label: "Sets per muscle a week",
        size: "s",
        note: "Last four weeks, against 10 for growth.",
      },
      {
        size: "s",
        stack: [
          {
            label: "Stronger since I started",
            size: "s",
            note: "Estimated 1-rep max, % of the first month.",
          },
          { label: "Muscles: last 30 days vs before", size: "s" },
        ],
      },
      {
        size: "s",
        stack: [
          { label: "Most trained exercises", size: "s", note: "Working sets." },
          { label: "Monthly weight lifted", size: "s", note: "Tonnes." },
        ],
      },
      { label: "Strongest lifts", size: "s" },
      {
        label: "Longest gym streaks",
        size: "s",
        fill: true,
      },
      {
        label: "Weight lifted vs length",
        size: "s",
        note: "kg lifted against minutes, per session.",
      },
      {
        label: "Training mix by month",
        size: "s",
        note: "Share of sets by muscle.",
      },
      {
        label: "Records each month",
        size: "s",
        note: "Lifts past their best estimated 1-rep max.",
      },
      {
        size: "s",
        stack: [
          { label: "Gym days vs rest days", size: "s" },
          {
            label: "Chest press progress",
            size: "s",
            note: "Heaviest set per workout, kg.",
          },
        ],
      },
    ],
  },
  {
    title: "Walking, sleep and weather",
    charts: [
      {
        size: "l",
        stack: [
          { label: "Steps calendar", size: "l" },
          {
            label: "Sleep per night",
            size: "l",
            note: "Hours a night, weekly average.",
          },
        ],
      },
      {
        size: "s",
        stack: [
          {
            label: "What goes with what",
            size: "s",
            note: "Orange: directly proportional. Blue: inversely proportional.",
          },
          {
            label: "Resting heart rate",
            size: "s",
            note: "Weekly average, bpm.",
          },
        ],
      },
      { label: "Steps by weekday", size: "s" },
      { label: "Sleep by weekday", size: "s", note: "Hours." },
      {
        label: "Good days",
        size: "s",
        note: "Trained, 8,000+ steps, 7+ hours of sleep, this year.",
      },
      { label: "How long I sleep", size: "s", note: "Hours a night." },
      {
        label: "Warmer days, more walking",
        size: "s",
        note: "Steps against the day's high in Porto, °C.",
      },
      {
        label: "What rain changes",
        size: "s",
        note: "A rainy day as % of a dry one.",
      },
    ],
  },
  {
    title: "Movies and TV",
    charts: [
      {
        label: "Watch calendar",
        size: "l",
        note: "Films and episodes each day.",
      },
      { label: "Hours by genre", size: "s" },
      { label: "Recently watched posters", size: "l" },
      {
        label: "Most watched shows",
        size: "s",
        note: "Episodes.",
        fill: true,
      },
      { label: "What I watch each month", size: "l", note: "Hours." },
      { label: "Movies by decade", size: "s" },
    ],
  },
  {
    title: "Code and writing",
    charts: [
      { label: "GitHub commits calendar", size: "w" },
      {
        label: "What I worked on",
        size: "l",
        note: "Weekly commits to my busiest repos this year.",
      },
      { label: "Most active public repos", size: "s", note: "Commits." },
      { label: "When I code", size: "l", note: "By weekday and hour, UTC." },
      {
        label: "Longest commit streaks",
        size: "s",
        fill: true,
      },
      { label: "Words I post", size: "l", note: "Most used words on Bluesky." },
      {
        size: "s",
        stack: [
          { label: "Commits per year", size: "s" },
          {
            label: "Languages I write",
            size: "s",
            note: "Share of code in my public repos.",
          },
        ],
      },
    ],
  },
];

// Each synced table and the column that dates its rows.
const SYNCED: Array<[table: string, column: string]> = [
  ["scrobbles", "played_at"],
  ["workouts", "started_at"],
  ["workout_sets", "started_at"],
  ["health_days", "date"],
  ["sleep_sessions", "started_at"],
  ["watch_history", "watched_at"],
  ["weather", "date"],
  ["heart_rate", "time"],
  ["contributions", "date"],
  ["commits", "committed_at"],
];

const DAY_MS = 86_400_000;

/**
 * Tables and bar lists show their top rows only, so tiles stay short. A fill
 * tile gets enough for the tallest tile beside it; the page hides the rest.
 */
function rowsShown(chart: string | undefined, fill: boolean): number {
  if (fill) return 20;
  if (chart === undefined) return 7;
  if (chart === "BAR") return 8;
  return Number.POSITIVE_INFINITY;
}

/** Charts that draw their rows the same in any order. */
const UNORDERED = new Set(["SCATTER", "BOX", "HISTOGRAM", "CORRELATE", "VENN"]);

function shuffled<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, key: Math.random() }))
    .toSorted((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

const LASTFM_COVER =
  /^https:\/\/lastfm\.freetls\.fastly\.net\/i\/u\/(?:300x300\/)?([0-9a-f]{32})\.(jpg|jpeg|png|gif|webp)$/;

/** A last.fm cover becomes a small static copy served from this origin. */
function sameOriginCover(value: StatValue): StatValue {
  const match = LASTFM_COVER.exec(String(value));
  return match ? `/cover/${match[1]}.${match[2]}.webp` : value;
}

/** What a chart sends: its columns and rows. */
interface SentRows {
  columns: string[];
  rows: StatValue[][];
}

/**
 * Day-by-day rows, sent so no single day can be read back from them.
 * Calendars get each day's shade (1 to 4 by quartile, as the page works it
 * out) instead of its number. Charts that draw rows in any order get them
 * shuffled, since rows in date order date themselves, and a venn's days
 * become numbers.
 */
function hideDays(
  stage: Stage | undefined,
  columns: string[],
  rows: StatValue[][],
): SentRows {
  if (stage?.name === "CALENDAR") {
    const day = columns.indexOf(stage.args[0] ?? "");
    const value = columns.indexOf(stage.args[1] ?? "");
    const byDay = new Map<string, number>();
    for (const row of rows) {
      const key = String(row[day] ?? "").slice(0, 10);
      byDay.set(key, (byDay.get(key) ?? 0) + (Number(row[value]) || 0));
    }
    const active = [...byDay.values()]
      .filter((total) => total > 0)
      .toSorted((a, b) => a - b);
    const quartiles = [0.25, 0.5, 0.75].map(
      (q) => active[Math.floor(q * (active.length - 1))] ?? 0,
    );
    return {
      columns: [columns[day] ?? "", columns[value] ?? ""],
      rows: [...byDay].map(([key, total]) => [
        key,
        total > 0 ? 1 + quartiles.filter((limit) => total > limit).length : 0,
      ]),
    };
  }
  if (!UNORDERED.has(stage?.name ?? "")) return { columns, rows };
  if (stage?.name !== "VENN") return { columns, rows: shuffled(rows) };
  const item = columns.indexOf(stage.args[1] ?? "");
  const ids = new Map(
    shuffled([...new Set(rows.map((row) => row[item]))]).map((key, index) => [
      key,
      index + 1,
    ]),
  );
  return {
    columns,
    rows: shuffled(rows).map((row) =>
      row.map((cell, index) =>
        index === item ? (ids.get(cell) ?? null) : cell,
      ),
    ),
  };
}

/** Monday 00:00 UTC of the week `now` falls in: where the stats stop. */
export function weekStart(now: number = Date.now()): number {
  const day = Math.floor(now / DAY_MS) * DAY_MS;
  // 1970-01-01 was a Thursday, so Monday is three days on from it.
  const sinceMonday = (Math.floor(day / DAY_MS) + 3) % 7;
  return day - sinceMonday * DAY_MS;
}

/** Run `work` with Date.now, which sql.js reads for 'now', fixed at `time`. */
export function atTime<T>(time: number, work: () => T): T {
  const real = Date.now;
  Date.now = () => time;
  try {
    return work();
  } finally {
    Date.now = real;
  }
}

export type StatValue = string | number | null;

export interface StatChart {
  label: string;
  note: string | null;
  fill: boolean;
  /** Whether the chart stretches to any height (see GROWS). */
  grow: boolean;
  columns: string[];
  rows: StatValue[][];
  stages: Stage[];
}

/** One column of a row: a tile, or tiles one above the other. */
export interface StatColumn {
  size: TileSize;
  charts: StatChart[];
}

export interface StatGroup {
  title: string;
  columns: StatColumn[];
}

export interface Stats {
  /** The last moment the charts cover, in ms: the Sunday before the cut. */
  asOf: number;
  groups: StatGroup[];
}

const valueOf = (value: SqlValue): StatValue =>
  value instanceof Uint8Array ? null : value;

let cached: { cut: number; stats: Stats } | undefined;
let working: { cut: number; stats: Promise<Stats> } | undefined;

/** Bump when the data behind the charts changes in a way the definitions
 * do not show (a clean-up in Directus, a change to the export), so saved
 * stats are worked out again. */
const DATA_VERSION = 2;

/** Names the saved stats by what they were worked out from: the week, the
 * data version and the chart list with each chart's query. */
const savedName = (cut: number): string => {
  const definitions = JSON.stringify([DATA_VERSION, STAT_GROUPS, PRESETS]);
  const digest = createHash("sha256").update(definitions).digest("hex");
  return `stats-${cut}-${digest.slice(0, 16)}.json`;
};

/**
 * Every chart's rows, worked out once a week. They are kept in memory and
 * on disk, so a restart (every deploy) reads them back rather than running
 * every query again; changing a chart or its query makes new ones. While a
 * new week's are worked out, last week's are served.
 */
export async function getStats(): Promise<Stats> {
  const cut = weekStart();
  if (cached?.cut === cut) return cached.stats;
  if (working?.cut !== cut) {
    const stats = loadStats(cut).finally(() => {
      if (working?.stats === stats) working = undefined;
    });
    working = { cut, stats };
  }
  if (cached) {
    working.stats.catch((error: Error) =>
      console.error("[stats] this week's failed", error),
    );
    return cached.stats;
  }
  return working.stats;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Works the stats out now and again just after each Monday cut, so no
 * visitor waits for them. The server calls it once, at boot. */
export function keepStatsFresh(): void {
  getStats().catch((error: Error) =>
    console.error("[stats] warm-up failed", error),
  );
  const next = weekStart() + WEEK_MS + 60_000;
  setTimeout(keepStatsFresh, next - Date.now());
}

async function loadStats(cut: number): Promise<Stats> {
  const name = savedName(cut);
  const saved = await readCache(name);
  if (saved) {
    try {
      // SAFETY: written by this function from a Stats value, under a name
      // that changes with the chart definitions.
      const stats = JSON.parse(new TextDecoder().decode(saved.data)) as Stats;
      cached = { cut, stats };
      return stats;
    } catch (error) {
      console.error("[stats] the saved copy did not read", error);
    }
  }
  const stats = await workOut(cut);
  cached = { cut, stats };
  void writeCache(name, JSON.stringify(stats), "stats-");
  return stats;
}

/**
 * Runs every chart's query over a copy of the data built for it from
 * Directus (src/lib/db/export.ts cleans and reshapes it), cut at `cut`.
 * The copy is thrown away after.
 */
async function workOut(cut: number): Promise<Stats> {
  const [bytes, SQL] = await Promise.all([buildPublicDatabase(), sql()]);
  const cutTime = new Date(cut).toISOString();
  const asOf = cut - 1;
  const db = new SQL.Database(new Uint8Array(bytes));
  try {
    registerFunctions(db);
    for (const [table, column] of SYNCED) {
      db.run(`DELETE FROM ${table} WHERE ${column} >= ?`, [
        column === "date" ? cutTime.slice(0, 10) : cutTime,
      ]);
    }
    // Songs and titles first played since then would give the week away.
    db.run(
      "DELETE FROM songs WHERE id NOT IN (SELECT song_id FROM scrobbles WHERE song_id IS NOT NULL)",
    );
    db.run(
      "DELETE FROM titles WHERE id NOT IN (SELECT title_id FROM watch_history WHERE title_id IS NOT NULL)",
    );
    const chart = ({ label, note, fill }: StatTile): StatChart[] => {
      const preset = PRESETS.find((item) => item.label === label);
      if (!preset) {
        console.error(`[stats] no example called "${label}"`);
        return [];
      }
      const pipeline = parsePipeline(preset.sql);
      try {
        const [result] = atTime(asOf, () => db.exec(pipeline.sql));
        if (!result || result.values.length === 0) return [];
        const shown = pipeline.stages.find(
          (stage) => COMMANDS.get(stage.name)?.renders,
        );
        const sent = hideDays(
          shown,
          result.columns,
          result.values.map((row) => row.map(valueOf)),
        );
        return [
          {
            label,
            note: note ?? null,
            fill: fill ?? false,
            grow: GROWS.has(shown?.name ?? ""),
            columns: sent.columns,
            rows: sent.rows
              .slice(0, rowsShown(shown?.name, fill ?? false))
              .map((row) => row.map(sameOriginCover)),
            stages: pipeline.stages,
          },
        ];
      } catch (error) {
        console.error(`[stats] "${label}" failed`, error);
        return [];
      }
    };
    const groups = STAT_GROUPS.map((group) => ({
      title: group.title,
      columns: group.charts.flatMap((item): StatColumn[] => {
        const charts =
          "stack" in item ? item.stack.flatMap(chart) : chart(item);
        return charts.length > 0 ? [{ size: item.size, charts }] : [];
      }),
    }));
    return { asOf, groups };
  } finally {
    db.close();
  }
}
