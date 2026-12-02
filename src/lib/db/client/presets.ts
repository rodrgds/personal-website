export interface Preset {
  label: string;
  sql: string;
}

export const PRESETS: Preset[] = [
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
|> LINE(month, songs, years)`,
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
    sql: `SELECT date, steps, round(sleep_minutes / 60.0, 1) AS sleep_hours
FROM health_days
WHERE steps IS NOT NULL AND sleep_minutes IS NOT NULL
|> SCATTER(steps, sleep_hours, date)`,
  },
  {
    label: "Sleep per night",
    sql: `SELECT date, round(sum(minutes) / 60.0, 1) AS hours
FROM sleep_sessions
GROUP BY date
ORDER BY date
|> LINE(date, hours, months)`,
  },
  {
    label: "Steps calendar",
    sql: `SELECT date, steps
FROM health_days
|> CALENDAR(date, steps)`,
  },
  {
    label: "Weight vs reps",
    sql: `SELECT weight_kg, reps, started_at
FROM workout_sets
WHERE exercise = 'Romanian Deadlift (Barbell)'
  AND set_type = 'normal' AND weight_kg > 0
|> SCATTER(weight_kg, reps, started_at)`,
  },
  {
    label: "Music by hour",
    sql: `SELECT strftime('%H', played_at) AS hour, count(*) AS songs
FROM scrobbles
GROUP BY hour
ORDER BY hour
|> BAR(hour, songs)`,
  },
  {
    label: "Films and episodes calendar",
    sql: `SELECT substr(watched_at, 1, 10) AS day, count(*) AS plays
FROM watch_history
WHERE is_backfill = 0 AND watched_at IS NOT NULL
GROUP BY day
|> CALENDAR(day, plays)`,
  },
];
