import type { JsonObject } from "../json";

export interface SleepSessionInterval extends JsonObject {
  date: string;
  session_end_time: string;
  duration_seconds: number;
}

const MILLISECONDS_PER_SECOND = 1_000;

export function getSleepSessionStartTime(
  session: Pick<SleepSessionInterval, "session_end_time" | "duration_seconds">,
): string {
  const endTime = new Date(session.session_end_time).getTime();
  return new Date(
    endTime - session.duration_seconds * MILLISECONDS_PER_SECOND,
  ).toISOString();
}
