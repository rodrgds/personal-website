import type { JsonObject } from "../json";

export const ACTIVITY_SOURCES = [
  "github",
  "hevy",
  "leetcode",
  "steps",
  "sleep",
  "music",
  "tv",
  "posts",
] as const;

export const SYNC_SOURCES = [
  "github",
  "hevy",
  "leetcode",
  "listenbrainz",
  "wetrakr",
  "bluesky",
  "weather",
] as const;

export type ActivitySource = (typeof ACTIVITY_SOURCES)[number];
export type SyncSource = (typeof SYNC_SOURCES)[number];
export type SyncMode = "incremental" | "full";

export interface DataSourceRow extends JsonObject {
  id: string;
  label: string;
  cursor: string | null;
  state: JsonObject | null;
  status: "pending" | "running" | "healthy" | "error";
  last_synced_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  records_synced: number;
}

export interface SyncResult {
  source: SyncSource;
  mode: SyncMode;
  seen: number;
  written: number;
  cursor: string | null;
}

export const SOURCE_LABELS = {
  github: "GitHub",
  hevy: "Hevy",
  leetcode: "LeetCode",
  listenbrainz: "ListenBrainz",
  wetrakr: "WeTrakr",
  bluesky: "Bluesky",
  weather: "Weather",
} as const satisfies Record<SyncSource, string>;
