import type { JsonValue } from "../json";

// What the ListenBrainz sync keeps (src/lib/personal-data/sync.ts), so
// music_scrobbles holds one row per song actually played.
//
// The scrobblers also log YouTube videos that are not music: esports
// matches, podcasts, vlogs. The sync never stores them.

/** Channels that only ever scrobbled videos, lower case. */
const NOT_MUSIC_ARTISTS = new Set([
  "andry strong",
  "blast premier",
  "blastpremier",
  "cali hoss | calisthenics",
  "cs2",
  "esl counter-strike",
  "eslcsb",
  "ewc_cs",
  "gaules",
  "mountain adventures",
  "mudman-dan",
  "mymind",
  "naval",
  "ohnepixel raw",
  "paper2audio",
  "pmfordie",
  "red bull bc one",
  "reysu",
  "rtp arena cs:go",
  "tagno",
  "valve",
  "vital csgo",
  "zoreh",
  "창민",
]);

const NOT_MUSIC_ARTIST = /podcast/i;

/** Titles of streams and match videos. */
const NOT_MUSIC_TRACK =
  /\b(esports|playoffs?|grand finals?|semifinals?|play-in|pro league|cs2|csgo|counter-strike)\b|^LIVE:|\bS\d+E\d+\b/i;

export function isMusic(artist: string | null, track: string | null): boolean {
  const name = (artist ?? "").trim();
  if (NOT_MUSIC_ARTISTS.has(name.toLowerCase())) return false;
  if (NOT_MUSIC_ARTIST.test(name)) return false;
  return !NOT_MUSIC_TRACK.test(track ?? "");
}

interface Listen {
  id: string;
  played_at: string;
  artist: string;
  track: string;
  album?: JsonValue;
  album_mbid?: JsonValue;
  recording_mbid?: JsonValue;
}

/** One listen: the same song by the same artist in the same second. */
export function listenKey(
  row: Pick<Listen, "played_at" | "artist" | "track">,
): string {
  const second = Math.floor(Date.parse(row.played_at) / 1_000);
  return `${second}\0${row.artist}\0${row.track}`;
}

/** How much a copy says about its song: a matched recording first, then
 * an album id, then an album name. */
const richness = (row: Listen): number =>
  (row.recording_mbid ? 4 : 0) + (row.album_mbid ? 2 : 0) + (row.album ? 1 : 0);

/**
 * ListenBrainz can hold a listen twice (sent by two scrobblers, under
 * different album names), and the album is part of a row's id. Keeps the
 * copy that says most about the song (the lowest id on a tie) and returns
 * the rest as `extra`.
 */
export interface ListenCopies<T> {
  kept: T[];
  extra: T[];
}

export function oneCopyPerListen<T extends Listen>(rows: T[]): ListenCopies<T> {
  const best = new Map<string, T>();
  for (const row of rows) {
    const key = listenKey(row);
    const current = best.get(key);
    if (
      !current ||
      richness(row) > richness(current) ||
      (richness(row) === richness(current) && row.id < current.id)
    ) {
      best.set(key, row);
    }
  }
  const kept = new Set(best.values());
  return {
    kept: rows.filter((row) => kept.has(row)),
    extra: rows.filter((row) => !kept.has(row)),
  };
}
