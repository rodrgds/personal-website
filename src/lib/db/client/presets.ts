export interface Preset {
  label: string;
  sql: string;
}

export const PRESETS: Preset[] = [
  {
    label: "Tables",
    sql: `SELECT s.name, s.type, d.description
FROM sqlite_schema s
LEFT JOIN _docs d ON d.name = s.name AND coalesce(d.column_name, '') = ''
WHERE s.type IN ('table', 'view')
ORDER BY s.type, s.name`,
  },
  { label: "Doing now", sql: "SELECT * FROM now" },
  {
    label: "Projects",
    sql: "SELECT name, tagline, status, start_date, end_date, repo FROM projects",
  },
  {
    label: "Top rated films and shows",
    sql: `SELECT kind, title, year, rating, creator
FROM faves
WHERE kind IN ('movies', 'shows')
ORDER BY rating DESC, title`,
  },
  {
    label: "Top artists",
    sql: `SELECT artist, count(*) AS plays
FROM scrobbles
WHERE played_at >= days_ago(365)
GROUP BY artist
ORDER BY plays DESC
LIMIT 15
|> BAR(artist, plays)`,
  },
  {
    label: "Songs per month",
    sql: `SELECT month(played_at) AS month, count(*) AS songs
FROM scrobbles
GROUP BY 1
ORDER BY 1
|> LINE(month, songs)`,
  },
  {
    label: "Commits calendar",
    sql: `SELECT date, count
FROM contributions
WHERE source = 'github'
|> CALENDAR(date, count)`,
  },
  {
    label: "Muscles, last 30 days",
    sql: `SELECT primary_muscle, count(*) AS sets
FROM workout_sets
WHERE started_at >= days_ago(30) AND set_type != 'warmup'
GROUP BY primary_muscle
|> MUSCLES(primary_muscle, sets)`,
  },
  {
    label: "Heaviest lifts",
    sql: `SELECT exercise, max(weight_kg) AS max_kg, count(*) AS sets
FROM workout_sets
WHERE set_type = 'normal' AND weight_kg > 0
GROUP BY exercise
ORDER BY max_kg DESC
LIMIT 25`,
  },
  {
    label: "Most watched shows",
    sql: `SELECT show_title, count(*) AS episodes, sum(plays) AS plays
FROM watch_history
WHERE kind = 'episode' AND show_title IS NOT NULL
GROUP BY show_title
ORDER BY episodes DESC
LIMIT 20`,
  },
  {
    label: "Recent posters",
    sql: `SELECT coalesce(show_title, title) AS title, max(poster_url) AS poster_url
FROM watch_history
WHERE poster_url IS NOT NULL AND watched_at IS NOT NULL
GROUP BY 1
ORDER BY max(watched_at) DESC
LIMIT 24
|> GALLERY(poster_url, title)`,
  },
  {
    label: "Latest thoughts",
    sql: `SELECT published_at, text, likes
FROM thoughts
WHERE is_reply = 0
ORDER BY published_at DESC
LIMIT 20`,
  },
  {
    label: "Sleep vs steps",
    sql: `SELECT month(date) AS month,
  round(avg(steps)) AS avg_steps,
  round(avg(sleep_minutes) / 60.0, 1) AS avg_sleep_hours
FROM health_days
WHERE steps IS NOT NULL
GROUP BY 1
ORDER BY 1`,
  },
];
