// The scrobblers also log YouTube videos that are not music: esports
// matches, podcasts, vlogs. The public database leaves them out.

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
