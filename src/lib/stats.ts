// The charts on /stats: most of the old /db examples, run on the server
// against the public database. Only each chart's result rows reach the
// browser, never the tables behind them. The synced data (music, health,
// training, TV, weather, code) stops at the start of the week, and the charts
// are worked out once a week, so checking the page often tells nobody what
// I did today. Directus keeps everything. Add a chart by its example's label
// in src/lib/db/client/presets.ts, with the size of its tile.
import type { SqlValue } from "sql.js";

import { registerFunctions } from "./db/client/functions";
import { COMMANDS, parsePipeline } from "./db/client/pipeline";
import type { Stage } from "./db/client/pipeline";
import { PRESETS } from "./db/client/presets";
import { sql } from "./db/export";
import { getPublicDatabase } from "./db/server";

/** How much of a row a chart takes: a third, half, two thirds or all of it. */
export type TileSize = "s" | "m" | "l" | "w";

interface StatTile {
  /** The example's label in presets.ts, shown as the tile's title. */
  label: string;
  size: TileSize;
  /** A short line under the title, only where the title needs one. */
  note?: string;
  /** Rows the tile spans, beside that many stacked tiles. */
  span?: number;
  /** A bar list beside a taller tile shows as many bars as fit beside it. */
  fill?: boolean;
}

// Laid out on six tracks. Each row pairs charts of a set height (bars,
// tables, venns, calendars) with charts that stretch to fill the row (lines,
// scatters, columns, streams, histograms, treemaps), so no tile is left with
// a gap under it.
export const STAT_GROUPS: Array<{ title: string; charts: StatTile[] }> = [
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
      { label: "Gym calendar", size: "l" },
      {
        label: "How long workouts take",
        size: "s",
        note: "Minutes per session.",
      },
      {
        label: "Muscles trained (30 days)",
        size: "s",
        note: "Working sets per muscle.",
        span: 3,
      },
      {
        label: "Sets per muscle a week",
        size: "s",
        note: "Last four weeks, against 10 for growth.",
        span: 3,
      },
      {
        label: "Stronger since I started",
        size: "s",
        note: "Estimated 1-rep max, % of the first month.",
      },
      { label: "Gym days vs rest days", size: "s" },
      { label: "Muscles: last 30 days vs before", size: "s" },
      {
        label: "Every lift, getting stronger",
        size: "l",
        note: "Each session's best, as % of that lift's first two weeks.",
      },
      { label: "Most trained exercises", size: "s", note: "Working sets." },
      { label: "Strongest lifts", size: "s" },
      { label: "Longest gym streaks", size: "s", note: "Days in a row." },
      { label: "Monthly weight lifted", size: "s", note: "Tonnes." },
      {
        label: "Training mix by month",
        size: "m",
        note: "Share of sets by muscle.",
      },
      {
        label: "Records each month",
        size: "m",
        note: "Lifts past their best estimated 1-rep max.",
      },
      {
        label: "Weight lifted vs length",
        size: "m",
        note: "kg lifted against minutes, per session.",
      },
      {
        label: "Chest press progress",
        size: "m",
        note: "Heaviest set per workout, kg.",
      },
    ],
  },
  {
    title: "Walking, sleep and weather",
    charts: [
      { label: "Steps calendar", size: "l" },
      {
        label: "What goes with what",
        size: "s",
        note: "Orange: they rise together. Blue: one falls as the other rises.",
        span: 2,
      },
      {
        label: "Sleep per night",
        size: "s",
        note: "Hours, seven-night average.",
      },
      { label: "Resting heart rate", size: "s", note: "Weekly average, bpm." },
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
      { label: "Watch calendar", size: "l" },
      { label: "Hours by genre", size: "s" },
      { label: "Recently watched posters", size: "l" },
      { label: "Most watched shows", size: "s", note: "Episodes." },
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
      { label: "Longest commit streaks", size: "s", note: "Days in a row." },
      {
        label: "Words I post",
        size: "l",
        note: "Most used words on Bluesky.",
        span: 2,
      },
      { label: "Commits per year", size: "s" },
      {
        label: "Languages I write",
        size: "s",
        note: "Share of code in my public repos.",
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

/** Tables and bar lists show their top rows only, so tiles stay short. */
function rowsShown(chart: string | undefined, fill: boolean): number {
  if (chart === undefined) return 7;
  // Enough for the tallest tile beside it; the page hides what won't fit.
  if (chart === "BAR") return fill ? 20 : 8;
  return Number.POSITIVE_INFINITY;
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
  size: TileSize;
  span: number;
  fill: boolean;
  columns: string[];
  rows: StatValue[][];
  stages: Stage[];
}

export interface StatGroup {
  title: string;
  charts: StatChart[];
}

export interface Stats {
  /** The last moment the charts cover, in ms: the Sunday before the cut. */
  asOf: number;
  groups: StatGroup[];
}

const valueOf = (value: SqlValue): StatValue =>
  value instanceof Uint8Array ? null : value;

let cached: { cut: number; stats: Stats } | undefined;

/** Every chart's rows, worked out again once a week. */
export async function getStats(): Promise<Stats> {
  const cut = weekStart();
  if (cached?.cut === cut) return cached.stats;
  const [{ bytes, at }, SQL] = await Promise.all([getPublicDatabase(), sql()]);
  const cutTime = new Date(cut).toISOString();
  const asOf = cut - 1;
  const db = new SQL.Database(bytes);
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
    const groups = STAT_GROUPS.map((group) => ({
      title: group.title,
      charts: group.charts.flatMap(
        ({ label, size, note, span, fill }): StatChart[] => {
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
            const values = result.values.slice(
              0,
              rowsShown(shown?.name, fill ?? false),
            );
            return [
              {
                label,
                note: note ?? null,
                size,
                span: span ?? 1,
                fill: fill ?? false,
                columns: result.columns,
                rows: values.map((row) => row.map(valueOf)),
                stages: pipeline.stages,
              },
            ];
          } catch (error) {
            console.error(`[stats] "${label}" failed`, error);
            return [];
          }
        },
      ),
    }));
    const stats = { asOf, groups };
    // A copy built before the cut may miss the last hours of the week, so it
    // is used now and worked out again from the next one.
    if (at >= cut) cached = { cut, stats };
    return stats;
  } finally {
    db.close();
  }
}
