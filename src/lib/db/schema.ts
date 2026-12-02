// The public tables of rgo.sqlite. Column tuples are [name, SQL type,
// description]; descriptions end up in the `_docs` table, which /db reads
// for its sidebar and completions.

export interface PublicTable {
  name: string;
  description: string;
  columns: Array<[string, string, string?]>;
  indexes?: string[][];
}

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
    description: "Every song played, from Last.fm.",
    columns: [
      ["played_at", "TEXT", "ISO timestamp (UTC)"],
      ["artist", "TEXT"],
      ["track", "TEXT"],
      ["album", "TEXT"],
      ["image_url", "TEXT", "Album or track cover"],
      ["url", "TEXT", "Last.fm page"],
    ],
  },
  {
    name: "workouts",
    description: "Gym sessions logged in Hevy.",
    columns: [
      ["id", "TEXT PRIMARY KEY"],
      ["title", "TEXT"],
      ["routine", "TEXT", "Routine it followed"],
      ["started_at", "TEXT", "ISO timestamp (UTC)"],
      ["ended_at", "TEXT"],
      ["duration_minutes", "INTEGER"],
    ],
    indexes: [["started_at"]],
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
    description: "Daily phone health totals.",
    columns: [
      ["date", "TEXT PRIMARY KEY", "YYYY-MM-DD"],
      ["steps", "INTEGER"],
      [
        "sleep_minutes",
        "INTEGER",
        "Time covered by that day's sleep_sessions (overlaps counted once)",
      ],
    ],
  },
  {
    name: "sleep_sessions",
    description: "Nights of sleep, attributed to the day they ended.",
    columns: [
      ["date", "TEXT", "YYYY-MM-DD"],
      ["ended_at", "TEXT"],
      ["minutes", "INTEGER"],
    ],
    indexes: [["date"]],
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
      ["tmdb_id", "INTEGER"],
      ["poster_url", "TEXT"],
    ],
    indexes: [["watched_at"], ["show_title"]],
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
      "One row per day: commits, LeetCode, songs, gym minutes, steps, sleep, plays and posts.",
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
  coalesce(posts.n, 0) AS posts
FROM days d
LEFT JOIN github ON github.date = d.date
LEFT JOIN leetcode ON leetcode.date = d.date
LEFT JOIN songs ON songs.date = d.date
LEFT JOIN gym ON gym.date = d.date
LEFT JOIN health_days ON health_days.date = d.date
LEFT JOIN sleep ON sleep.date = d.date
LEFT JOIN plays ON plays.date = d.date
LEFT JOIN posts ON posts.date = d.date
WHERE d.date IS NOT NULL
ORDER BY d.date`,
  },
];
