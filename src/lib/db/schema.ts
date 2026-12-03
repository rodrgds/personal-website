// The public tables of rgo.sqlite. Column tuples are [name, SQL type,
// description]; descriptions end up in the `_docs` table, which /db reads
// for its sidebar and completions.

export interface PublicTable {
  name: string;
  description: string;
  columns: Array<[string, string, string?]>;
  indexes?: string[][];
  /**
   * For synced data: the column that dates a row, holding a date or a
   * timestamp. Rows from the last DELAY_DAYS are left out of the export.
   */
  delayed?: [string, "date" | "time"];
}

/**
 * For privacy, the public database ends this many days ago for synced data
 * (music, health, workouts, TV, code). Content (posts, CV, uses, faves,
 * thoughts) is current. /db runs every query on a clock set back to match.
 */
export const DELAY_DAYS = 30;

export const PUBLIC_TABLES: PublicTable[] = [
  {
    name: "posts",
    description: "Published writings (/posts/<id>). Body is Markdown.",
    columns: [
      ["id", "TEXT PRIMARY KEY", "Slug in the URL"],
      ["title", "TEXT"],
      ["description", "TEXT"],
      ["published_at", "TEXT", "YYYY-MM-DD"],
      ["updated_at", "TEXT", "YYYY-MM-DD"],
      ["tags", "TEXT", "JSON array; use json_each(tags)"],
      ["body", "TEXT", "Markdown"],
    ],
  },
  {
    name: "pages",
    description: "Prose pages such as about.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["title", "TEXT"],
      ["body", "TEXT", "Markdown"],
    ],
  },
  {
    name: "cv",
    description:
      "Every CV entry: work, projects, education, certifications, honors.",
    columns: [
      ["id", "TEXT PRIMARY KEY", "Slug, /cv/<id>"],
      ["kind", "TEXT", "experience, project, education, certification, honor"],
      ["name", "TEXT", "Company, project, school, course or award"],
      ["short", "TEXT", "Compact name"],
      ["tagline", "TEXT", "One line on a project"],
      ["role", "TEXT", "Job title, role on a project, or degree"],
      ["area", "TEXT", "Field of study"],
      ["org", "TEXT", "Issuer of a certification or honor"],
      ["org_short", "TEXT", "Compact company or issuer name"],
      ["employment_type", "TEXT", "full-time, part-time, internship, ..."],
      ["category", "TEXT", "personal or university (projects)"],
      ["status", "TEXT", "active, paused, archived, wip (projects)"],
      ["location", "TEXT"],
      ["start_date", "TEXT", "YYYY-MM, or the date of a one-off"],
      ["end_date", "TEXT", "YYYY-MM; NULL while running"],
      ["grade", "TEXT"],
      ["url", "TEXT"],
      ["repo", "TEXT", "GitHub owner/name"],
      ["logo_url", "TEXT", "Logo image"],
      ["cover_url", "TEXT", "Cover image"],
      ["featured", "INTEGER", "1 if featured"],
      ["tags", "TEXT", "JSON array of technologies and topics"],
      ["bullets", "TEXT", "JSON array of highlights"],
      ["related", "TEXT", "JSON array of related cv ids"],
      ["body", "TEXT", "Markdown"],
    ],
    indexes: [["kind"]],
  },
  {
    name: "faves",
    description: "Favourite movies, shows, podcasts, books, blogs and more.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      [
        "kind",
        "TEXT",
        "movies, shows, podcasts, books, blogs, articles, videos, cool",
      ],
      ["title", "TEXT"],
      ["creator", "TEXT", "Author, host or creator"],
      ["year", "TEXT"],
      ["rating", "INTEGER", "1 to 5"],
      ["url", "TEXT"],
      ["tmdb_id", "INTEGER"],
      ["image_url", "TEXT", "Poster or cover"],
      ["icon", "TEXT", "Emoji"],
      ["comment", "TEXT"],
      ["categories", "TEXT", "JSON array"],
      ["sort", "INTEGER", "Order within its kind"],
    ],
    indexes: [["kind"]],
  },
  {
    name: "uses",
    description: "Apps, services and tools (/uses). parent nests a row.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["section", "TEXT"],
      ["subsection", "TEXT"],
      ["parent", "TEXT REFERENCES uses (id)", "The row this sits under"],
      ["name", "TEXT"],
      ["url", "TEXT"],
      ["description", "TEXT"],
      ["logo_url", "TEXT", "Logo image"],
      ["referral", "INTEGER", "1 for a referral link"],
      ["sort", "INTEGER"],
    ],
  },
  {
    name: "socials",
    description: "Accounts on other sites.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["label", "TEXT"],
      ["handle", "TEXT"],
      ["url", "TEXT"],
      ["logo_url", "TEXT", "Logo image"],
      ["is_primary", "INTEGER", "1 if shown first"],
    ],
  },
  {
    name: "scrobbles",
    description:
      "Every song played: Last.fm until November 2026, ListenBrainz since (videos that are not music left out).",
    columns: [
      ["played_at", "TEXT", "ISO timestamp (UTC)"],
      ["artist", "TEXT"],
      ["track", "TEXT"],
      ["album", "TEXT"],
      ["image_url", "TEXT", "Album or track cover"],
      ["url", "TEXT", "Last.fm or MusicBrainz page"],
      [
        "song_id",
        "TEXT REFERENCES songs (id)",
        "The song in songs; NULL when MusicBrainz has no match (about 1 in 5)",
      ],
    ],
    indexes: [["played_at"], ["song_id"]],
    delayed: ["played_at", "time"],
  },
  {
    name: "songs",
    description:
      "Every song in scrobbles that MusicBrainz knows: genres, length, release date, artist, and how many ListenBrainz users play it.",
    columns: [
      ["id", "TEXT PRIMARY KEY", "MusicBrainz recording id"],
      ["title", "TEXT"],
      ["artist", "TEXT"],
      ["length_seconds", "INTEGER", "Song length"],
      ["release_date", "TEXT", "First release, YYYY-MM-DD or YYYY"],
      ["release_year", "INTEGER"],
      [
        "genres",
        "TEXT",
        "JSON array of genres, strongest first (song, album and artist tags); use json_each(genres)",
      ],
      ["genre", "TEXT", "Strongest genre, often narrow (dance-pop, pop rap)"],
      [
        "genre_family",
        "TEXT",
        "Broad family for charts: pop, hip hop, rock, r&b, electronic, latin, afro, reggae, jazz, classical, soundtrack, folk, blues or other",
      ],
      [
        "artist_area",
        "TEXT",
        "Where the first artist is from (country or city)",
      ],
      ["artist_type", "TEXT", "Person or Group"],
      [
        "global_listeners",
        "INTEGER",
        "ListenBrainz users who played it; low means obscure",
      ],
      ["global_listens", "INTEGER", "Plays by all ListenBrainz users"],
    ],
    indexes: [["genre_family"], ["genre"]],
  },
  {
    name: "workouts",
    description: "Gym sessions logged in Hevy.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["title", "TEXT"],
      ["routine", "TEXT", "Routine it followed"],
      ["split", "TEXT", "Routine folder / training split"],
      ["description", "TEXT", "Workout notes"],
      ["started_at", "TEXT", "ISO timestamp (UTC)"],
      ["ended_at", "TEXT"],
      ["duration_minutes", "INTEGER"],
    ],
    indexes: [["started_at"]],
    delayed: ["started_at", "time"],
  },
  {
    name: "workout_sets",
    description: "Each set of each exercise in a workout.",
    columns: [
      ["workout_id", "TEXT REFERENCES workouts (id)", "The workout"],
      ["started_at", "TEXT", "The workout's start"],
      ["exercise_index", "INTEGER"],
      ["exercise", "TEXT", "Exercise name"],
      ["exercise_id", "TEXT REFERENCES exercises (id)", "The exercise"],
      ["primary_muscle", "TEXT", "chest, lats, quadriceps, ..."],
      ["set_index", "INTEGER"],
      ["set_type", "TEXT", "normal, warmup, dropset, failure"],
      ["weight_kg", "REAL"],
      ["reps", "INTEGER"],
      ["distance_m", "REAL"],
      ["duration_s", "INTEGER"],
      ["rpe", "REAL"],
    ],
    delayed: ["started_at", "time"],
  },
  {
    name: "exercises",
    description: "Hevy exercises and the muscles they train.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["title", "TEXT"],
      ["primary_muscle", "TEXT"],
      ["secondary_muscles", "TEXT", "JSON array"],
      ["is_custom", "INTEGER"],
    ],
  },
  {
    name: "health_days",
    description:
      "Daily health metrics from Health Connect (steps, sleep stages, heart rate, vitals).",
    columns: [
      ["date", "TEXT PRIMARY KEY", "YYYY-MM-DD"],
      ["steps", "INTEGER"],
      [
        "sleep_minutes",
        "INTEGER",
        "Time covered by that day's sleep_sessions (overlaps counted once)",
      ],
      [
        "deep_sleep_minutes",
        "INTEGER",
        "Deep sleep minutes (empty: the sleep app does not share stages)",
      ],
      ["rem_sleep_minutes", "INTEGER", "REM sleep minutes (empty, as above)"],
      ["light_sleep_minutes", "INTEGER", "Light sleep minutes"],
      ["awake_sleep_minutes", "INTEGER", "Awake minutes during sleep"],
      ["resting_hr", "INTEGER", "Resting heart rate (bpm)"],
      ["avg_hr", "INTEGER", "Daily average heart rate (bpm)"],
      ["min_hr", "INTEGER", "Daily lowest heart rate (bpm)"],
      ["max_hr", "INTEGER", "Daily highest heart rate (bpm)"],
      ["hrv_ms", "REAL", "Heart rate variability RMSSD (ms)"],
      ["respiratory_rate", "REAL", "Breaths per minute"],
      [
        "distance_m",
        "INTEGER",
        "Meters covered in walks and runs recorded as workouts on the phone, not all walking: use steps for that",
      ],
      ["active_calories", "INTEGER", "Active calories burned (kcal)"],
      [
        "total_calories",
        "INTEGER",
        "Calories (kcal) as the phone reports them. Many days are below a resting burn, so this misses part of the day; do not read it as the total burned",
      ],
      ["weight_kg", "REAL", "Body weight (kg)"],
      ["body_fat_pct", "REAL", "Body fat (%)"],
      ["vo2_max", "REAL", "Estimated VO2 max (mL/kg/min)"],
    ],
    delayed: ["date", "date"],
  },
  {
    name: "sleep_sessions",
    description:
      "Nights of sleep with optional stage breakdowns, attributed to the day they ended.",
    columns: [
      ["date", "TEXT", "YYYY-MM-DD"],
      ["started_at", "TEXT", "ISO timestamp (UTC)"],
      ["ended_at", "TEXT", "ISO timestamp (UTC)"],
      ["minutes", "INTEGER"],
      ["deep_minutes", "INTEGER", "Deep sleep minutes"],
      ["rem_minutes", "INTEGER", "REM sleep minutes"],
      ["light_minutes", "INTEGER", "Light sleep minutes"],
      ["awake_minutes", "INTEGER", "Awake minutes during sleep"],
      ["data_origin", "TEXT", "App package that recorded this session"],
    ],
    indexes: [["date"]],
    delayed: ["started_at", "time"],
  },
  {
    name: "watch_history",
    description:
      "Every film and episode watched (WeTrakr), with rewatches in plays.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["kind", "TEXT", "movie or episode"],
      ["title", "TEXT", "Film title, or S01E03 for an episode"],
      ["show_title", "TEXT"],
      ["season", "INTEGER"],
      ["episode", "INTEGER"],
      ["year", "INTEGER", "Release or air year"],
      ["watched_at", "TEXT", "Latest play; NULL if unknown"],
      ["watched_at_unknown", "INTEGER"],
      ["is_backfill", "INTEGER", "1 if logged in bulk on one day"],
      ["plays", "INTEGER"],
      ["rating", "INTEGER", "Personal rating if set"],
      ["tmdb_id", "INTEGER"],
      ["poster_url", "TEXT"],
      ["title_id", "TEXT REFERENCES titles (id)", "The film or show in titles"],
      ["runtime_minutes", "INTEGER", "Length of this film or episode"],
    ],
    indexes: [["watched_at"], ["show_title"], ["title_id"]],
    delayed: ["watched_at", "time"],
  },
  {
    name: "titles",
    description:
      "Every film and show in watch_history, with TMDB genres, countries and language.",
    columns: [
      ["id", "TEXT PRIMARY KEY", "movie:<tmdb id> or tv:<tmdb id>"],
      ["kind", "TEXT", "movie or show"],
      ["title", "TEXT"],
      ["release_year", "INTEGER", "Release, or first air year"],
      ["genres", "TEXT", "JSON array of TMDB genres; use json_each(genres)"],
      ["genre", "TEXT", "First TMDB genre"],
      [
        "countries",
        "TEXT",
        "JSON array of ISO country codes (production or origin)",
      ],
      ["language", "TEXT", "Original language, ISO 639-1"],
      ["runtime_minutes", "INTEGER", "Film length, or a usual episode's"],
    ],
    indexes: [["genre"]],
  },
  {
    name: "weather",
    description: "Daily weather in Porto (Open-Meteo), local days.",
    columns: [
      ["date", "TEXT PRIMARY KEY", "YYYY-MM-DD"],
      ["temp_max_c", "REAL", "Highest temperature, °C"],
      ["temp_min_c", "REAL", "Lowest temperature, °C"],
      ["temp_mean_c", "REAL", "Mean temperature, °C"],
      ["rain_mm", "REAL", "Rain and other precipitation, mm"],
      ["rain_hours", "REAL", "Hours with precipitation"],
      ["sunshine_hours", "REAL", "Hours of sunshine"],
      ["daylight_hours", "REAL", "Sunrise to sunset"],
      ["wind_max_kmh", "REAL", "Strongest wind, km/h"],
      ["condition", "TEXT", "clear, cloudy, fog, drizzle, rain, snow or storm"],
      ["sunrise", "TEXT", "Local time, YYYY-MM-DDTHH:MM"],
      ["sunset", "TEXT", "Local time, YYYY-MM-DDTHH:MM"],
    ],
    delayed: ["date", "date"],
  },
  {
    name: "heart_rate",
    description:
      "Heart rate in 15-minute buckets from the phone (Health Connect), since the readings started being kept.",
    columns: [
      ["time", "TEXT PRIMARY KEY", "Bucket start, ISO timestamp (UTC)"],
      [
        "local_time",
        "TEXT",
        "Bucket start in Porto, YYYY-MM-DD HH:MM; use for hours of the day",
      ],
      ["bpm", "REAL", "Average beats per minute"],
      ["min_bpm", "INTEGER"],
      ["max_bpm", "INTEGER"],
    ],
    indexes: [["local_time"]],
    delayed: ["time", "time"],
  },
  {
    name: "contributions",
    description: "Daily GitHub contributions and LeetCode submissions.",
    columns: [
      ["source", "TEXT", "github or leetcode"],
      ["date", "TEXT", "YYYY-MM-DD"],
      ["count", "INTEGER"],
    ],
    indexes: [["date"]],
    delayed: ["date", "date"],
  },
  {
    name: "repos",
    description:
      "Public GitHub repositories of rodrgds and of the organisations rodrgds owns.",
    columns: [
      [
        "name",
        "TEXT PRIMARY KEY",
        "Repository name: <name> for rodrgds/<name>, <org>/<name> for an organisation's",
      ],
      ["description", "TEXT"],
      ["primary_language", "TEXT"],
      ["stars", "INTEGER"],
      ["forks", "INTEGER"],
      ["is_fork", "INTEGER", "1 if forked"],
      ["is_archived", "INTEGER", "1 if archived"],
      ["created_at", "TEXT", "ISO timestamp (UTC)"],
      ["pushed_at", "TEXT", "Last push (UTC)"],
      ["url", "TEXT"],
    ],
    indexes: [["primary_language"], ["pushed_at"]],
  },
  {
    name: "repo_languages",
    description: "Code size in bytes per language for each public repository.",
    columns: [
      ["repo", "TEXT REFERENCES repos (name)", "The repository"],
      ["language", "TEXT", "Programming language"],
      ["bytes", "INTEGER", "Bytes of code"],
    ],
    indexes: [["repo"], ["language"]],
  },
  {
    name: "commits",
    description:
      "Commits authored by rodrgds on the public non-fork repositories in repos.",
    columns: [
      ["sha", "TEXT PRIMARY KEY", "Git commit hash"],
      ["repo", "TEXT REFERENCES repos (name)", "Public repository"],
      ["committed_at", "TEXT", "ISO timestamp (UTC)"],
      ["message", "TEXT", "Commit headline"],
      ["additions", "INTEGER", "Lines added"],
      ["deletions", "INTEGER", "Lines removed"],
      ["changed_files", "INTEGER", "Files changed"],
      ["language", "TEXT", "Repository primary language"],
    ],
    indexes: [["committed_at"], ["repo"]],
    delayed: ["committed_at", "time"],
  },
  {
    name: "thoughts",
    description: "Short posts (Bluesky; crossposted everywhere).",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["text", "TEXT"],
      ["published_at", "TEXT"],
      ["url", "TEXT"],
      ["is_reply", "INTEGER"],
      ["likes", "INTEGER"],
      ["reposts", "INTEGER"],
      ["replies", "INTEGER"],
      ["images", "TEXT", "JSON array of {thumb, fullsize, alt}"],
    ],
    indexes: [["published_at"]],
  },
];

export const VIEWS = [
  {
    name: "projects",
    description: "CV projects, newest first.",
    sql: "SELECT id, name, tagline, role, status, category, start_date, end_date, url, repo, tags FROM cv WHERE kind = 'project' ORDER BY start_date DESC",
  },
  {
    name: "now",
    description: "What is running now: current work, study and projects.",
    sql: "SELECT kind, id, name, role, start_date FROM cv WHERE kind IN ('experience', 'education', 'project') AND end_date IS NULL AND coalesce(status, 'active') NOT IN ('paused', 'archived') ORDER BY start_date DESC",
  },
  {
    name: "daily_activity",
    description:
      "One row per day: commits, LeetCode, songs, gym minutes, steps, sleep, plays, posts, resting heart rate and the weather.",
    sql: `WITH
  github AS (SELECT date, sum(count) AS n FROM contributions WHERE source = 'github' GROUP BY date),
  leetcode AS (SELECT date, sum(count) AS n FROM contributions WHERE source = 'leetcode' GROUP BY date),
  songs AS (SELECT substr(played_at, 1, 10) AS date, count(*) AS n FROM scrobbles GROUP BY 1),
  gym AS (SELECT substr(started_at, 1, 10) AS date, sum(duration_minutes) AS n FROM workouts GROUP BY 1),
  sleep AS (SELECT date, sum(minutes) AS n FROM sleep_sessions GROUP BY date),
  plays AS (SELECT substr(watched_at, 1, 10) AS date, count(*) AS n FROM watch_history WHERE is_backfill = 0 AND watched_at IS NOT NULL GROUP BY 1),
  posts AS (SELECT substr(published_at, 1, 10) AS date, count(*) AS n FROM thoughts GROUP BY 1),
  days AS (
    SELECT date FROM github UNION SELECT date FROM leetcode UNION SELECT date FROM songs
    UNION SELECT date FROM gym UNION SELECT date FROM health_days UNION SELECT date FROM sleep
    UNION SELECT date FROM plays UNION SELECT date FROM posts
  )
SELECT
  d.date,
  coalesce(github.n, 0) AS github,
  coalesce(leetcode.n, 0) AS leetcode,
  coalesce(songs.n, 0) AS songs,
  coalesce(gym.n, 0) AS gym_minutes,
  health_days.steps AS steps,
  sleep.n AS sleep_minutes,
  coalesce(plays.n, 0) AS plays,
  coalesce(posts.n, 0) AS posts,
  health_days.resting_hr AS resting_hr,
  weather.temp_max_c AS temp_max_c,
  weather.rain_mm AS rain_mm,
  weather.sunshine_hours AS sunshine_hours
FROM days d
LEFT JOIN github ON github.date = d.date
LEFT JOIN leetcode ON leetcode.date = d.date
LEFT JOIN songs ON songs.date = d.date
LEFT JOIN gym ON gym.date = d.date
LEFT JOIN health_days ON health_days.date = d.date
LEFT JOIN sleep ON sleep.date = d.date
LEFT JOIN plays ON plays.date = d.date
LEFT JOIN posts ON posts.date = d.date
LEFT JOIN weather ON weather.date = d.date
WHERE d.date IS NOT NULL
ORDER BY d.date`,
  },
];
