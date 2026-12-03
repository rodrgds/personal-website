import { createHash, timingSafeEqual } from "node:crypto";

import type { APIRoute } from "astro";
import { z } from "astro/zod";

import {
  isJsonNumber,
  isJsonObject,
  isJsonString,
  parseJson,
  type JsonObject,
  type JsonValue,
} from "../../../lib/json";
import { getPersonalDataDirectus } from "../../../lib/personal-data/directus";
import { getSleepSessionStartTime } from "../../../lib/personal-data/sleep";

export const prerender = false;

const MAX_BODY_BYTES = 4 * 1_024 * 1_024;
const MAX_RECORDS_PER_METRIC = 50_000;
const MAX_SLEEP_SESSIONS = 4_000;
const MAX_REQUESTS_PER_MINUTE = 30;
const rateLimits = new Map<string, { count: number; resetAt: number }>();

const macroDroidPayloadSchema = z
  .object({
    date: z.iso.date(),
    timezone: z.string().min(1).max(64).optional().default("Europe/Lisbon"),
    observed_at: z.iso.datetime({ offset: true }),
    steps: z.number().int().min(0).max(200_000).optional(),
    sleep_minutes: z.number().int().min(0).max(1_440).optional(),
    active_minutes: z.number().int().min(0).max(1_440).optional(),
  })
  .refine(
    (payload) =>
      payload.steps !== undefined ||
      payload.sleep_minutes !== undefined ||
      payload.active_minutes !== undefined,
    { message: "At least one daily measurement is required" },
  );

const healthConnectHeaderSchema = z.object({
  timestamp: z.iso.datetime({ offset: true }),
  app_version: z.string().min(1).max(64),
});

const HEALTH_METRIC_KEYS = [
  "steps",
  "sleep",
  "heart_rate",
  "resting_heart_rate",
  "heart_rate_variability",
  "heart_rate_variability_rmssd",
  "hrv",
  "oxygen_saturation",
  "spo2",
  "respiratory_rate",
  "distance",
  "active_calories",
  "active_calories_burned",
  "total_calories",
  "total_calories_burned",
  "weight",
  "body_fat",
  "vo2_max",
  "vo2max",
] as const;

type HealthMetricKey = (typeof HEALTH_METRIC_KEYS)[number];

type HealthMetrics = { [K in HealthMetricKey]: JsonObject[] };

interface ParsedHealthConnectWebhook {
  timestamp: string;
  app_version: string;
  metrics: HealthMetrics;
}

function parseMetricRecords(
  raw: JsonValue | undefined,
  maxItems: number,
): JsonObject[] | null {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > maxItems) return null;
  const rows: JsonObject[] = [];
  for (const item of raw) {
    if (isJsonObject(item)) rows.push(item);
  }
  return rows;
}

function parseHealthConnectWebhook(
  raw: JsonValue,
):
  | { ok: true; data: ParsedHealthConnectWebhook }
  | { ok: false; error: string } {
  if (!isJsonObject(raw)) {
    return { ok: false, error: "Payload must be a JSON object" };
  }
  const header = healthConnectHeaderSchema.safeParse({
    timestamp: raw.timestamp,
    app_version: raw.app_version,
  });
  if (!header.success) {
    return {
      ok: false,
      error: header.error.issues.map((issue) => issue.message).join("; "),
    };
  }

  const metrics: HealthMetrics = {
    steps: [],
    sleep: [],
    heart_rate: [],
    resting_heart_rate: [],
    heart_rate_variability: [],
    heart_rate_variability_rmssd: [],
    hrv: [],
    oxygen_saturation: [],
    spo2: [],
    respiratory_rate: [],
    distance: [],
    active_calories: [],
    active_calories_burned: [],
    total_calories: [],
    total_calories_burned: [],
    weight: [],
    body_fat: [],
    vo2_max: [],
    vo2max: [],
  };

  let totalRecords = 0;
  for (const key of HEALTH_METRIC_KEYS) {
    const limit = key === "sleep" ? MAX_SLEEP_SESSIONS : MAX_RECORDS_PER_METRIC;
    const parsed = parseMetricRecords(raw[key], limit);
    if (parsed === null) {
      return { ok: false, error: `Invalid or oversized metric array: ${key}` };
    }
    metrics[key] = parsed;
    totalRecords += parsed.length;
  }

  if (totalRecords === 0) {
    return {
      ok: false,
      error: "At least one health metric record is required",
    };
  }

  return {
    ok: true,
    data: {
      timestamp: header.data.timestamp,
      app_version: header.data.app_version,
      metrics,
    },
  };
}

interface NormalizedHealthDay {
  date: string;
  timezone: string;
  observed_at: string;
  steps?: number;
  sleep_minutes?: number;
  active_minutes?: number;
  resting_hr?: number;
  avg_hr?: number;
  min_hr?: number;
  max_hr?: number;
  hrv_ms?: number;
  spo2_pct?: number;
  respiratory_rate?: number;
  distance_m?: number;
  active_calories?: number;
  total_calories?: number;
  weight_kg?: number;
  body_fat_pct?: number;
  vo2_max?: number;
  source: "macrodroid" | "health_connect";
}

interface StoredHealthDay extends JsonObject {
  id: string;
  date: string;
  timezone: string;
  observed_at: string;
  steps: number | null;
  sleep_minutes: number | null;
  active_minutes: number | null;
  resting_hr: number | null;
  avg_hr: number | null;
  min_hr: number | null;
  max_hr: number | null;
  hrv_ms: number | null;
  spo2_pct: number | null;
  respiratory_rate: number | null;
  distance_m: number | null;
  active_calories: number | null;
  total_calories: number | null;
  weight_kg: number | null;
  body_fat_pct: number | null;
  vo2_max: number | null;
  source: string;
}

interface StoredSleepSession extends JsonObject {
  id: string;
  date: string;
  session_start_time: string | null;
  session_end_time: string;
  duration_seconds: number;
  deep_seconds: number | null;
  rem_seconds: number | null;
  light_seconds: number | null;
  awake_seconds: number | null;
  data_origin: string | null;
  observed_at: string;
  source: "health_connect";
}

interface StoredHeartRate extends JsonObject {
  id: string;
  time: string;
  bpm: number;
  min_bpm: number | null;
  max_bpm: number | null;
  samples: number;
}

interface NormalizedHealthConnectPayload {
  days: NormalizedHealthDay[];
  sleepSessions: StoredSleepSession[];
  heartRate: StoredHeartRate[];
}

/** Heart rate is kept in buckets of this length, the phone's coarsest. */
const HEART_RATE_BUCKET_MS = 15 * 60_000;

interface SleepStageTotals {
  deep: number | null;
  rem: number | null;
  light: number | null;
  awake: number | null;
}

function json<TBody extends object>(body: TBody, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function authorized(request: Request, expectedKey: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const suppliedHash = createHash("sha256").update(supplied).digest();
  const expectedHash = createHash("sha256").update(expectedKey).digest();
  return timingSafeEqual(suppliedHash, expectedHash);
}

function withinRateLimit(clientAddress: string): boolean {
  const now = Date.now();
  const current = rateLimits.get(clientAddress);
  if (!current || current.resetAt <= now) {
    rateLimits.set(clientAddress, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= MAX_REQUESTS_PER_MINUTE;
}

function dateInTimeZone(value: string, timeZone: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsed);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function pickString(record: JsonObject, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (isJsonString(value) && value.trim() !== "") return value;
  }
  return null;
}

function pickNumber(record: JsonObject, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (isJsonNumber(value) && Number.isFinite(value)) return value;
  }
  return null;
}

function pickTime(record: JsonObject): string | null {
  return pickString(
    record,
    "start_time",
    "time",
    "timestamp",
    "end_time",
    "date",
  );
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function normalizePercent(value: number): number {
  return value > 0 && value <= 1 ? value * 100 : value;
}

type SleepStageBucket = "deep" | "rem" | "light" | "awake";

function classifySleepStage(
  raw: JsonValue | undefined,
): SleepStageBucket | null {
  if (isJsonNumber(raw)) {
    if (raw === 5) return "deep";
    if (raw === 6) return "rem";
    if (raw === 4) return "light";
    if (raw === 1 || raw === 3 || raw === 7) return "awake";
    return null;
  }
  if (!isJsonString(raw)) return null;
  const normalized = raw.toLowerCase().replace(/^stage_type_/, "");
  if (normalized.includes("deep")) return "deep";
  if (normalized.includes("rem")) return "rem";
  if (normalized.includes("light")) return "light";
  if (normalized.includes("awake") || normalized.includes("out_of_bed")) {
    return "awake";
  }
  return null;
}

function extractSleepStages(
  rawStages: JsonValue | undefined,
): SleepStageTotals {
  if (!Array.isArray(rawStages) || rawStages.length === 0) {
    return { deep: null, rem: null, light: null, awake: null };
  }
  let deep = 0;
  let rem = 0;
  let light = 0;
  let awake = 0;
  let sawKnown = false;

  for (const item of rawStages) {
    if (!isJsonObject(item)) continue;
    const bucket = classifySleepStage(item.stage ?? item.type ?? item.name);
    if (!bucket) continue;

    let seconds = pickNumber(item, "duration_seconds", "seconds");
    if (seconds === null) {
      const minutes = pickNumber(item, "duration_minutes", "minutes");
      if (minutes !== null) seconds = minutes * 60;
    }
    if (seconds === null) {
      const start = pickString(item, "start_time");
      const end = pickString(item, "end_time");
      if (start && end) {
        const diff = (Date.parse(end) - Date.parse(start)) / 1_000;
        if (Number.isFinite(diff) && diff > 0) seconds = diff;
      }
    }
    if (seconds === null || seconds <= 0) continue;

    sawKnown = true;
    const rounded = Math.round(seconds);
    if (bucket === "deep") deep += rounded;
    else if (bucket === "rem") rem += rounded;
    else if (bucket === "light") light += rounded;
    else awake += rounded;
  }

  if (!sawKnown) return { deep: null, rem: null, light: null, awake: null };
  return { deep, rem, light, awake };
}

function extractDataOrigin(record: JsonObject): string | null {
  const direct = pickString(record, "data_origin", "origin", "source_app");
  if (direct) return direct.slice(0, 128);
  const metadata = record.metadata;
  if (isJsonObject(metadata)) {
    const origin = pickString(metadata, "data_origin", "package_name");
    if (origin) return origin.slice(0, 128);
  }
  return null;
}

interface DayAccumulator {
  day: NormalizedHealthDay;
  hrSum: number;
  hrCount: number;
  hrMin: number;
  hrMax: number;
  restingHrSum: number;
  restingHrCount: number;
  hrvSum: number;
  hrvCount: number;
  spo2Sum: number;
  spo2Count: number;
  respSum: number;
  respCount: number;
  weightSum: number;
  weightCount: number;
  bodyFatSum: number;
  bodyFatCount: number;
  vo2Sum: number;
  vo2Count: number;
}

function normalizeHealthConnectWebhook(
  payload: ParsedHealthConnectWebhook,
  timezone: string,
): NormalizedHealthConnectPayload {
  const { metrics } = payload;
  const accumulators = new Map<string, DayAccumulator>();
  const getAcc = (timestamp: string): DayAccumulator | null => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(timestamp)
      ? timestamp
      : dateInTimeZone(timestamp, timezone);
    if (!date) return null;
    const existing = accumulators.get(date);
    if (existing) return existing;
    const acc: DayAccumulator = {
      day: {
        date,
        timezone,
        observed_at: payload.timestamp,
        source: "health_connect",
      },
      hrSum: 0,
      hrCount: 0,
      hrMin: Infinity,
      hrMax: -Infinity,
      restingHrSum: 0,
      restingHrCount: 0,
      hrvSum: 0,
      hrvCount: 0,
      spo2Sum: 0,
      spo2Count: 0,
      respSum: 0,
      respCount: 0,
      weightSum: 0,
      weightCount: 0,
      bodyFatSum: 0,
      bodyFatCount: 0,
      vo2Sum: 0,
      vo2Count: 0,
    };
    accumulators.set(date, acc);
    return acc;
  };

  for (const record of metrics.steps) {
    const time = pickTime(record);
    const count = pickNumber(record, "count", "steps", "value");
    if (!time || count === null || count < 0 || count > 200_000) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.day.steps = (acc.day.steps ?? 0) + Math.round(count);
  }

  for (const record of metrics.distance) {
    const time = pickTime(record);
    const meters = pickNumber(
      record,
      "distance_meters",
      "meters",
      "distance",
      "value",
    );
    if (!time || meters === null || meters < 0 || meters > 300_000) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.day.distance_m = (acc.day.distance_m ?? 0) + Math.round(meters);
  }

  const activeCalRecords = [
    ...metrics.active_calories,
    ...metrics.active_calories_burned,
  ];
  for (const record of activeCalRecords) {
    const time = pickTime(record);
    const kcal = pickNumber(
      record,
      "energy_kcal",
      "kcal",
      "calories",
      "active_calories",
      "value",
    );
    if (!time || kcal === null || kcal < 0 || kcal > 25_000) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.day.active_calories = (acc.day.active_calories ?? 0) + Math.round(kcal);
  }

  const totalCalRecords = [
    ...metrics.total_calories,
    ...metrics.total_calories_burned,
  ];
  for (const record of totalCalRecords) {
    const time = pickTime(record);
    const kcal = pickNumber(
      record,
      "energy_kcal",
      "kcal",
      "calories",
      "total_calories",
      "value",
    );
    if (!time || kcal === null || kcal < 0 || kcal > 25_000) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.day.total_calories = (acc.day.total_calories ?? 0) + Math.round(kcal);
  }

  const buckets = new Map<
    number,
    { sum: number; count: number; min: number; max: number }
  >();
  const addHrSample = (
    time: string | null,
    bpm: number | null,
    minBpm: number | null = null,
    maxBpm: number | null = null,
  ): void => {
    if (!time) return;
    const at = Date.parse(time);
    if (Number.isFinite(at) && bpm !== null && bpm >= 25 && bpm <= 240) {
      const start = at - (at % HEART_RATE_BUCKET_MS);
      const bucket = buckets.get(start) ?? {
        sum: 0,
        count: 0,
        min: Infinity,
        max: -Infinity,
      };
      bucket.sum += bpm;
      bucket.count += 1;
      bucket.min = Math.min(bucket.min, minBpm ?? bpm);
      bucket.max = Math.max(bucket.max, maxBpm ?? bpm);
      buckets.set(start, bucket);
    }
    const acc = getAcc(time);
    if (!acc) return;
    if (bpm !== null && bpm >= 25 && bpm <= 240) {
      acc.hrSum += bpm;
      acc.hrCount += 1;
      acc.hrMin = Math.min(acc.hrMin, bpm);
      acc.hrMax = Math.max(acc.hrMax, bpm);
    }
    if (minBpm !== null && minBpm >= 25 && minBpm <= 240) {
      acc.hrMin = Math.min(acc.hrMin, minBpm);
    }
    if (maxBpm !== null && maxBpm >= 25 && maxBpm <= 240) {
      acc.hrMax = Math.max(acc.hrMax, maxBpm);
    }
  };

  for (const record of metrics.heart_rate) {
    const fallbackTime = pickTime(record);
    if (Array.isArray(record.samples) && record.samples.length > 0) {
      for (const sample of record.samples) {
        if (!isJsonObject(sample)) continue;
        addHrSample(
          pickTime(sample) ?? fallbackTime,
          pickNumber(sample, "bpm", "beats_per_minute", "value"),
        );
      }
      continue;
    }
    addHrSample(
      fallbackTime,
      pickNumber(
        record,
        "avg",
        "avg_bpm",
        "beats_per_minute_avg",
        "bpm",
        "beats_per_minute",
        "average",
        "value",
      ),
      pickNumber(record, "min", "min_bpm", "beats_per_minute_min"),
      pickNumber(record, "max", "max_bpm", "beats_per_minute_max"),
    );
  }

  for (const record of metrics.resting_heart_rate) {
    const time = pickTime(record);
    const bpm = pickNumber(
      record,
      "bpm",
      "avg",
      "beats_per_minute",
      "avg_bpm",
      "resting_hr",
      "value",
    );
    if (!time || bpm === null || bpm < 25 || bpm > 180) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.restingHrSum += bpm;
    acc.restingHrCount += 1;
  }

  const hrvRecords = [
    ...metrics.heart_rate_variability,
    ...metrics.heart_rate_variability_rmssd,
    ...metrics.hrv,
  ];
  for (const record of hrvRecords) {
    const time = pickTime(record);
    const ms = pickNumber(
      record,
      "avg",
      "rmssd_ms",
      "rmssd",
      "heart_rate_variability_millis",
      "hrv_ms",
      "ms",
      "avg_rmssd_ms",
      "value",
    );
    if (!time || ms === null || ms <= 0 || ms > 500) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.hrvSum += ms;
    acc.hrvCount += 1;
  }

  const spo2Records = [...metrics.oxygen_saturation, ...metrics.spo2];
  for (const record of spo2Records) {
    const time = pickTime(record);
    const raw = pickNumber(
      record,
      "avg",
      "percentage",
      "avg_percentage",
      "spo2",
      "spo2_pct",
      "value",
    );
    if (!time || raw === null) continue;
    const pct = normalizePercent(raw);
    if (pct < 50 || pct > 100) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.spo2Sum += pct;
    acc.spo2Count += 1;
  }

  for (const record of metrics.respiratory_rate) {
    const time = pickTime(record);
    const rate = pickNumber(
      record,
      "avg",
      "rate",
      "breaths_per_minute",
      "respiratory_rate",
      "avg_rate",
      "value",
    );
    if (!time || rate === null || rate < 4 || rate > 80) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.respSum += rate;
    acc.respCount += 1;
  }

  for (const record of metrics.weight) {
    const time = pickTime(record);
    const kg = pickNumber(
      record,
      "avg",
      "weight_kg",
      "in_kilograms",
      "kg",
      "weight",
      "value",
    );
    if (!time || kg === null || kg < 20 || kg > 350) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.weightSum += kg;
    acc.weightCount += 1;
  }

  for (const record of metrics.body_fat) {
    const time = pickTime(record);
    const raw = pickNumber(
      record,
      "avg",
      "percentage",
      "body_fat_pct",
      "value",
    );
    if (!time || raw === null) continue;
    const pct = normalizePercent(raw);
    if (pct < 2 || pct > 80) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.bodyFatSum += pct;
    acc.bodyFatCount += 1;
  }

  for (const record of [...metrics.vo2_max, ...metrics.vo2max]) {
    const time = pickTime(record);
    const vo2 = pickNumber(
      record,
      "avg",
      "vo2_max",
      "vo2_milliliters_per_minute_kilogram",
      "value",
    );
    if (!time || vo2 === null || vo2 < 10 || vo2 > 110) continue;
    const acc = getAcc(time);
    if (!acc) continue;
    acc.vo2Sum += vo2;
    acc.vo2Count += 1;
  }

  for (const acc of accumulators.values()) {
    if (acc.hrCount > 0) acc.day.avg_hr = Math.round(acc.hrSum / acc.hrCount);
    if (Number.isFinite(acc.hrMin)) acc.day.min_hr = Math.round(acc.hrMin);
    if (Number.isFinite(acc.hrMax)) acc.day.max_hr = Math.round(acc.hrMax);
    if (acc.restingHrCount > 0) {
      acc.day.resting_hr = Math.round(acc.restingHrSum / acc.restingHrCount);
    }
    if (acc.hrvCount > 0) acc.day.hrv_ms = round1(acc.hrvSum / acc.hrvCount);
    if (acc.spo2Count > 0) {
      acc.day.spo2_pct = round1(acc.spo2Sum / acc.spo2Count);
    }
    if (acc.respCount > 0) {
      acc.day.respiratory_rate = round1(acc.respSum / acc.respCount);
    }
    if (acc.weightCount > 0) {
      acc.day.weight_kg = round1(acc.weightSum / acc.weightCount);
    }
    if (acc.bodyFatCount > 0) {
      acc.day.body_fat_pct = round1(acc.bodyFatSum / acc.bodyFatCount);
    }
    if (acc.vo2Count > 0) {
      acc.day.vo2_max = round1(acc.vo2Sum / acc.vo2Count);
    }
  }

  const sleepSessions = new Map<string, StoredSleepSession>();
  for (const record of metrics.sleep) {
    const endTime = pickString(record, "session_end_time", "end_time");
    let duration = pickNumber(record, "duration_seconds");
    const explicitStart = pickString(
      record,
      "session_start_time",
      "start_time",
    );
    if (duration === null && explicitStart && endTime) {
      const diff = (Date.parse(endTime) - Date.parse(explicitStart)) / 1_000;
      if (Number.isFinite(diff) && diff > 0) duration = Math.round(diff);
    }
    if (!endTime || duration === null || duration < 1 || duration > 86_400) {
      continue;
    }
    const durationSeconds = Math.round(duration);
    const computedStart = getSleepSessionStartTime({
      session_end_time: endTime,
      duration_seconds: durationSeconds,
    });
    const date = dateInTimeZone(endTime, timezone);
    if (!date) continue;

    const stages = extractSleepStages(record.stages);
    const dataOrigin = extractDataOrigin(record);
    const id = `health-connect-sleep:${createHash("sha256")
      .update(computedStart)
      .digest("hex")
      .slice(0, 48)}`;

    const existing = sleepSessions.get(id);
    // Prefer a session copy that carries stage details if duplicates arrive.
    if (
      existing &&
      existing.deep_seconds !== null &&
      stages.deep === null &&
      stages.rem === null
    ) {
      continue;
    }
    sleepSessions.set(id, {
      id,
      date,
      session_start_time: explicitStart ?? computedStart,
      session_end_time: endTime,
      duration_seconds: durationSeconds,
      deep_seconds: stages.deep,
      rem_seconds: stages.rem,
      light_seconds: stages.light,
      awake_seconds: stages.awake,
      data_origin: dataOrigin,
      observed_at: payload.timestamp,
      source: "health_connect",
    });
  }

  const heartRate = [...buckets]
    .sort((left, right) => left[0] - right[0])
    .map(([start, bucket]): StoredHeartRate => {
      const time = new Date(start).toISOString();
      const inRange = (value: number): number | null =>
        Number.isFinite(value) && value >= 25 && value <= 240
          ? Math.round(value)
          : null;
      return {
        id: time,
        time,
        bpm: round1(bucket.sum / bucket.count),
        min_bpm: inRange(bucket.min),
        max_bpm: inRange(bucket.max),
        samples: bucket.count,
      };
    });

  return {
    heartRate,
    days: [...accumulators.values()]
      .map((acc) => acc.day)
      .sort((left, right) => left.date.localeCompare(right.date)),
    sleepSessions: [...sleepSessions.values()].sort((left, right) =>
      left.session_end_time.localeCompare(right.session_end_time),
    ),
  };
}

function readNum(
  row: StoredHealthDay | undefined,
  key: keyof StoredHealthDay,
): number | null {
  const value: JsonValue | undefined = row?.[key];
  return isJsonNumber(value) && Number.isFinite(value) ? value : null;
}

function isStoredHealthDay(value: JsonValue): value is StoredHealthDay {
  return (
    isJsonObject(value) &&
    isJsonString(value.id) &&
    isJsonString(value.date) &&
    isJsonString(value.observed_at)
  );
}

async function handleRequest(
  request: Request,
  clientAddress: string,
): Promise<Response> {
  const expectedKey = import.meta.env.PERSONAL_DATA_API_KEY;
  if (!expectedKey) return json({ error: "Ingestion is not configured" }, 503);
  if (!withinRateLimit(clientAddress)) {
    return json({ error: "Too many requests" }, 429);
  }
  if (!authorized(request, expectedKey)) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return json({ error: "Content-Type must be application/json" }, 415);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: "Request body is too large" }, 413);
  }
  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return json({ error: "Request body is too large" }, 413);
  }

  const rawPayload = parseJson(rawBody);
  if (rawPayload === null) {
    return json({ error: "Request body must be valid JSON" }, 400);
  }
  const macroDroidPayload = macroDroidPayloadSchema.safeParse(rawPayload);
  const healthConnectPayload = parseHealthConnectWebhook(rawPayload);
  if (!macroDroidPayload.success && !healthConnectPayload.ok) {
    return json(
      {
        error: "Invalid health payload",
        details: [
          ...macroDroidPayload.error.issues.map((issue) => issue.message),
          healthConnectPayload.error,
        ],
      },
      400,
    );
  }

  let payloads: NormalizedHealthDay[];
  let sleepSessions: StoredSleepSession[] = [];
  let heartRate: StoredHeartRate[] = [];
  const isMacroDroid = macroDroidPayload.success;
  if (macroDroidPayload.success) {
    payloads = [{ ...macroDroidPayload.data, source: "macrodroid" }];
  } else if (healthConnectPayload.ok) {
    const requestUrl = new URL(request.url);
    const timezone = requestUrl.searchParams.get("timezone") ?? "Europe/Lisbon";
    if (timezone.length > 64) {
      return json({ error: "Invalid timezone" }, 400);
    }
    try {
      dateInTimeZone(healthConnectPayload.data.timestamp, timezone);
    } catch {
      return json({ error: "Invalid timezone" }, 400);
    }
    const normalized = normalizeHealthConnectWebhook(
      healthConnectPayload.data,
      timezone,
    );
    payloads = normalized.days;
    sleepSessions = normalized.sleepSessions;
    heartRate = normalized.heartRate;
  } else {
    return json({ error: "Invalid health payload" }, 400);
  }

  const directus = getPersonalDataDirectus();
  const rows: StoredHealthDay[] = [];
  const ignored: Array<{ id: string; observed_at: string }> = [];
  const ids = payloads.map((payload) => `macrodroid:${payload.date}`);
  const currentRaw =
    ids.length === 0
      ? []
      : ids.length > 50
        ? await directus.readAll<JsonObject>("health_days")
        : await directus.readAll<JsonObject>("health_days", {
            filter: { id: { _in: ids } },
            limit: 100,
          });
  const currentById = new Map<string, StoredHealthDay>();
  for (const row of currentRaw) {
    if (isStoredHealthDay(row)) currentById.set(row.id, row);
  }

  for (const payload of payloads) {
    // Keep the original ID stable so switching the phone-side collector does
    // not create a second row for a date that MacroDroid already uploaded.
    const id = `macrodroid:${payload.date}`;
    const current = currentById.get(id);
    if (
      current &&
      new Date(payload.observed_at).getTime() <
        new Date(current.observed_at).getTime()
    ) {
      if (isMacroDroid) {
        return json(
          {
            error: "A newer reading already exists for this date",
            observed_at: current.observed_at,
          },
          409,
        );
      }
      ignored.push({ id, observed_at: current.observed_at });
      continue;
    }

    rows.push({
      id,
      date: payload.date,
      timezone: payload.timezone,
      observed_at: payload.observed_at,
      steps: payload.steps ?? readNum(current, "steps"),
      sleep_minutes: payload.sleep_minutes ?? readNum(current, "sleep_minutes"),
      active_minutes:
        payload.active_minutes ?? readNum(current, "active_minutes"),
      resting_hr: payload.resting_hr ?? readNum(current, "resting_hr"),
      avg_hr: payload.avg_hr ?? readNum(current, "avg_hr"),
      min_hr: payload.min_hr ?? readNum(current, "min_hr"),
      max_hr: payload.max_hr ?? readNum(current, "max_hr"),
      hrv_ms: payload.hrv_ms ?? readNum(current, "hrv_ms"),
      spo2_pct: payload.spo2_pct ?? readNum(current, "spo2_pct"),
      respiratory_rate:
        payload.respiratory_rate ?? readNum(current, "respiratory_rate"),
      distance_m: payload.distance_m ?? readNum(current, "distance_m"),
      active_calories:
        payload.active_calories ?? readNum(current, "active_calories"),
      total_calories:
        payload.total_calories ?? readNum(current, "total_calories"),
      weight_kg: payload.weight_kg ?? readNum(current, "weight_kg"),
      body_fat_pct: payload.body_fat_pct ?? readNum(current, "body_fat_pct"),
      vo2_max: payload.vo2_max ?? readNum(current, "vo2_max"),
      source: payload.source,
    });
  }

  const result =
    rows.length > 0
      ? await directus.upsertMany("health_days", rows)
      : { created: 0, updated: 0, skipped: 0 };
  const sleepResult =
    sleepSessions.length > 0
      ? await directus.upsertMany("sleep_sessions", sleepSessions)
      : { created: 0, updated: 0, skipped: 0 };
  const heartRateResult =
    heartRate.length > 0
      ? await directus.upsertMany("heart_rate", heartRate)
      : { created: 0, updated: 0, skipped: 0 };
  if (!isMacroDroid) {
    return json(
      {
        ok: true,
        accepted_days: rows.length,
        accepted_sleep_sessions: sleepSessions.length,
        accepted_heart_rate: heartRate.length,
        ignored,
        days: result,
        sleep_sessions: sleepResult,
        heart_rate: heartRateResult,
      },
      200,
    );
  }

  const id = rows[0]?.id;

  return json(
    {
      ok: true,
      id,
      created: result.created === 1,
      updated: result.updated === 1,
      unchanged: result.skipped === 1,
    },
    result.created === 1 ? 201 : 200,
  );
}

export const POST: APIRoute = ({ request, clientAddress }) =>
  handleRequest(request, clientAddress);

export const PUT = POST;
