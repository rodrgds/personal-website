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

/** How much of a row a chart takes: a quarter, third, half, two thirds or all. */
export type TileSize = "xs" | "s" | "m" | "l" | "w";

// Laid out on a grid of twelve tracks: a row is filled by tiles of about the
// same height, and a tall tile (true) takes two rows beside a stacked pair.
export const STAT_GROUPS: Array<{
  title: string;
  charts: Array<[label: string, size: TileSize, tall?: boolean]>;
}> = [
  {
    title: "This year",
    charts: [
      ["This year so far", "xs"],
      ["Good days", "xs"],
      ["Most intense days", "m"],
    ],
  },
  {
    title: "Music",
    charts: [
      ["Songs per month", "m"],
      ["Genres over the years", "m"],
      ["Top artists this year", "xs"],
      ["Most played songs ever", "xs"],
      ["Top albums of all time", "xs"],
      ["2-week song obsessions", "xs"],
      ["Artists, packed", "xs"],
      ["Music by hour", "xs"],
      ["Genres I play", "xs"],
      ["Artists I kept", "xs"],
      ["When I listen", "m"],
      ["Top artist each year", "xs"],
      ["When my songs came out", "xs"],
      ["What I lift to", "xs"],
      ["Where the artists are from", "xs"],
      ["One-hit wonders", "m"],
    ],
  },
  {
    title: "Gym",
    charts: [
      ["Gym calendar", "l"],
      ["Gym days vs rest days", "s"],
      ["Muscles trained (30 days)", "xs", true],
      ["Sets per muscle a week", "xs", true],
      ["Stronger since I started", "m"],
      ["Muscles: last 30 days vs before", "m"],
      ["Every lift, getting stronger", "m"],
      ["Weight lifted vs length", "xs"],
      ["How long workouts take", "xs"],
      ["Training mix by month", "s"],
      ["Records each month", "s"],
      ["Monthly weight lifted", "s"],
      ["Strongest lifts", "s"],
      ["Longest gym streaks", "s"],
      ["Most trained exercises", "s"],
    ],
  },
  {
    title: "Walking, sleep and weather",
    charts: [
      ["Steps calendar", "l"],
      ["What goes with what", "s", true],
      ["Sleep per night", "s"],
      ["Resting heart rate", "s"],
      ["Steps by weekday", "s"],
      ["Sleep by weekday", "s"],
      ["How long I sleep", "s"],
      ["Warmer days, more walking", "m"],
      ["What rain changes", "m"],
    ],
  },
  {
    title: "Movies and TV",
    charts: [
      ["Watch calendar", "l"],
      ["Movies by decade", "s"],
      ["What I watch each month", "m"],
      ["Hours by genre", "xs"],
      ["Most watched shows", "xs"],
      ["Recently watched posters", "w"],
    ],
  },
  {
    title: "Code and writing",
    charts: [
      ["GitHub commits calendar", "l"],
      ["When I code", "s"],
      ["Words I post", "s", true],
      ["What I worked on", "l"],
      ["Commits per year", "l"],
      ["Languages I write", "xs"],
      ["Most active public repos", "xs"],
      ["Longest commit streaks", "m"],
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
function rowsShown(chart: string | undefined): number {
  if (chart === undefined) return 7;
  if (chart === "BAR") return 8;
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
  description: string;
  size: TileSize;
  tall: boolean;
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
      charts: group.charts.flatMap(([label, size, tall]): StatChart[] => {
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
          const values = result.values.slice(0, rowsShown(shown?.name));
          return [
            {
              label,
              description: preset.description,
              size,
              tall: tall ?? false,
              columns: result.columns,
              rows: values.map((row) => row.map(valueOf)),
              stages: pipeline.stages,
            },
          ];
        } catch (error) {
          console.error(`[stats] "${label}" failed`, error);
          return [];
        }
      }),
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
