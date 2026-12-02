import { ActionError, defineAction } from "astro:actions";
import { z } from "astro/zod";

import { SimpleCache } from "../lib/cache";
import { queryPublicDatabase } from "../lib/db/server";
import {
  ACTIVITY_SOURCES,
  ACTIVITY_THRESHOLDS,
  type ActivitySource,
} from "../lib/personal-data/model";
import { buildActivityCalendar } from "./activity";

interface ActivityResult {
  contributions: ReturnType<typeof buildActivityCalendar>;
  total: number;
  startYear: number;
}

const activityCache = new SimpleCache<ActivityResult>(5 * 60 * 1000, 12);

/** Each metric's column in the public database's `daily_activity` view. */
const COLUMNS = {
  github: "github",
  hevy: "gym_minutes",
  leetcode: "leetcode",
  steps: "steps",
  sleep: "sleep_minutes",
  music: "songs",
  tv: "plays",
  posts: "posts",
} as const satisfies Record<ActivitySource, string>;

/**
 * Totals that count more than the calendar shows: TV counts every play,
 * rewatches and backfilled history included.
 */
const TOTALS = new Map<ActivitySource, string>([
  ["tv", "SELECT coalesce(sum(plays), 0) AS total FROM watch_history"],
]);

async function readActivity(source: ActivitySource): Promise<ActivityResult> {
  const column = COLUMNS[source];
  const rows = await queryPublicDatabase(
    `SELECT date, ${column} AS value FROM daily_activity WHERE ${column} > 0 ORDER BY date`,
  );
  const daily = new Map<string, number>();
  for (const row of rows) daily.set(String(row.date), Number(row.value));
  const totalQuery = TOTALS.get(source);
  const total = totalQuery
    ? Number((await queryPublicDatabase(totalQuery))[0]?.total ?? 0)
    : [...daily.values()].reduce((sum, value) => sum + value, 0);
  const first = rows[0]?.date;
  const startYear = first
    ? Number(String(first).slice(0, 4))
    : new Date().getUTCFullYear();

  return {
    contributions: buildActivityCalendar(
      daily,
      startYear,
      ACTIVITY_THRESHOLDS[source],
    ),
    total,
    startYear,
  };
}

export const getActivityData = defineAction({
  input: z.object({
    source: z.enum(ACTIVITY_SOURCES),
    forceRefresh: z.boolean().optional(),
  }),
  handler: async (input) => {
    const cacheKey = `activity:${input.source}`;
    if (!input.forceRefresh) {
      const cached = activityCache.get(cacheKey);
      if (cached) return cached;
    }

    try {
      const result = await activityCache.getOrSet(cacheKey, () =>
        readActivity(input.source),
      );
      return result;
    } catch (error) {
      throw new ActionError({
        code: "INTERNAL_SERVER_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Failed to load stored activity data",
      });
    }
  },
});
