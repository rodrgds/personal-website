// Example queries, grouped by topic. Every chart command has at least one,
// and each was checked against the real database to give a sensible result.

export interface Preset {
  label: string;
  sql: string;
}

export interface PresetGroup {
  title: string;
  presets: Preset[];
}

export const PRESET_GROUPS: PresetGroup[] = [
  {
    title: "Me",
    presets: [
      { label: "Doing now", sql: "SELECT * FROM now" },
      {
        label: "Career timeline",
        sql: `SELECT coalesce(short, name) AS name, kind, start_date, end_date
FROM cv
WHERE kind IN ('experience', 'education', 'project')
ORDER BY start_date
|> TIMELINE(name, start_date, end_date, kind)`,
      },
      {
        label: "Projects",
        sql: `SELECT name, tagline, status, start_date, tags
FROM projects`,
      },
      {
        label: "Skills I use most",
        sql: `SELECT tag.value AS skill, count(*) AS entries
FROM cv, json_each(cv.tags) AS tag
GROUP BY skill
ORDER BY entries DESC, skill
LIMIT 15
|> BAR(skill, entries)`,
      },
      {
        label: "Related entries",
        sql: `SELECT id, name, kind, related
FROM cv
WHERE json_array_length(related) > 0
ORDER BY start_date DESC`,
      },
      {
        label: "Favorites by kind",
        sql: `SELECT kind, count(*) AS items
FROM faves
GROUP BY kind
ORDER BY items DESC
|> PIE(kind, items)`,
      },
      {
        label: "Favorite films and shows",
        sql: `SELECT image_url, title
FROM faves
WHERE kind IN ('movies', 'shows') AND image_url IS NOT NULL
ORDER BY rating DESC, sort
|> GALLERY(image_url, title)`,
      },
      {
        label: "Uses tree",
        sql: `-- Sections and Free/Paid/Selfhosted become nodes of their own.
WITH nodes AS (
  SELECT section AS id, NULL AS parent, section AS name,
    NULL AS description, NULL AS url, min(sort) AS sort
  FROM uses GROUP BY section
  UNION ALL
  SELECT section || '/' || subsection, section, subsection,
    NULL, NULL, min(sort)
  FROM uses WHERE subsection IS NOT NULL GROUP BY section, subsection
  UNION ALL
  SELECT id, coalesce(parent, section || coalesce('/' || subsection, '')),
    name, description, url, sort
  FROM uses
)
SELECT id, parent, name, description, url
FROM nodes
ORDER BY sort
|> TREE(id, parent, name, description, url)`,
      },
    ],
  },
  {
    title: "Music",
    presets: [
      {
        label: "Top artists this year",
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
GROUP BY month
ORDER BY month
|> LINE(month, songs, years)`,
      },
      {
        label: "When I listen",
        sql: `SELECT weekday(played_at) AS day,
  strftime('%H', played_at) AS hour,
  count(*) AS songs
FROM scrobbles
GROUP BY day, hour
|> HEATMAP(hour, day, songs)`,
      },
      {
        label: "Latest songs",
        sql: `SELECT played_at, track, artist, album
FROM scrobbles
ORDER BY played_at DESC`,
      },
    ],
  },
  {
    title: "Gym",
    presets: [
      {
        label: "Muscles, last 30 days",
        sql: `SELECT primary_muscle, count(*) AS sets
FROM workout_sets
WHERE started_at >= days_ago(30) AND set_type != 'warmup'
GROUP BY primary_muscle
|> MUSCLES(primary_muscle, sets)`,
      },
      {
        label: "Chest press progress",
        sql: `SELECT date(started_at) AS day, max(weight_kg) AS kg
FROM workout_sets
WHERE exercise = 'Chest Press (Machine)'
  AND set_type != 'warmup' AND weight_kg > 0
GROUP BY day
ORDER BY day
|> LINE(day, kg, months)`,
      },
      {
        label: "Lifted vs workout length",
        sql: `SELECT w.title, w.duration_minutes AS minutes,
  round(sum(s.weight_kg * s.reps)) AS kg_lifted
FROM workouts AS w
JOIN workout_sets AS s ON s.workout_id = w.id
WHERE s.set_type != 'warmup' AND w.duration_minutes BETWEEN 10 AND 200
GROUP BY w.id
|> SCATTER(minutes, kg_lifted, title)`,
      },
      {
        label: "Heavier means fewer reps",
        sql: `SELECT weight_kg, reps, date(started_at) AS day
FROM workout_sets
WHERE exercise = 'Overhead Press (Dumbbell)'
  AND set_type IN ('normal', 'failure') AND weight_kg > 0
|> SCATTER(weight_kg, reps, day)`,
      },
      {
        label: "Workout lengths",
        sql: `SELECT duration_minutes
FROM workouts
WHERE duration_minutes BETWEEN 0 AND 120
|> HISTOGRAM(duration_minutes, 12)`,
      },
      {
        label: "Best lifts",
        sql: `SELECT exercise, max(weight_kg) AS max_kg,
  round(max(weight_kg * (1 + reps / 30.0)), 1) AS est_1rm_kg,
  count(*) AS sets
FROM workout_sets
WHERE set_type IN ('normal', 'failure') AND weight_kg > 0
GROUP BY exercise
HAVING sets >= 20
ORDER BY est_1rm_kg DESC
LIMIT 20`,
      },
      {
        label: "Last workout's sets",
        sql: `SELECT workout_id, exercise_id, exercise, primary_muscle,
  set_type, weight_kg, reps
FROM workout_sets
WHERE workout_id = (
  SELECT id FROM workouts ORDER BY started_at DESC LIMIT 1
)
ORDER BY exercise_index, set_index`,
      },
      {
        label: "Exercises I do",
        sql: `SELECT title, primary_muscle, secondary_muscles
FROM exercises
WHERE id IN (SELECT exercise_id FROM workout_sets)
ORDER BY title`,
      },
      {
        label: "Gym calendar",
        sql: `SELECT date(started_at) AS day, sum(duration_minutes) AS minutes
FROM workouts
GROUP BY day
|> CALENDAR(day, minutes)`,
      },
    ],
  },
  {
    title: "Health",
    presets: [
      {
        label: "Steps calendar",
        sql: `SELECT date, steps
FROM health_days
|> CALENDAR(date, steps)`,
      },
      {
        label: "Steps by weekday",
        sql: `SELECT weekday(date) AS day, round(avg(steps)) AS avg_steps
FROM health_days
WHERE steps IS NOT NULL
GROUP BY day
ORDER BY strftime('%w', date, '-1 day')
|> BAR(day, avg_steps)`,
      },
      {
        label: "Sleep per night",
        sql: `SELECT date, round(sleep_minutes / 60.0, 1) AS hours
FROM health_days
WHERE sleep_minutes IS NOT NULL
ORDER BY date
|> LINE(date, hours, months)`,
      },
      {
        label: "How long I sleep",
        sql: `SELECT round(sleep_minutes / 60.0, 1) AS hours
FROM health_days
WHERE sleep_minutes IS NOT NULL
|> HISTOGRAM(hours, 12)`,
      },
    ],
  },
  {
    title: "Watching",
    presets: [
      {
        label: "Most watched shows",
        sql: `SELECT show_title, count(*) AS episodes,
  min(year) AS since, max(poster_url) AS poster_url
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
        label: "Films by decade",
        sql: `SELECT ((year / 10) * 10) || 's' AS decade, count(*) AS films
FROM watch_history
WHERE kind = 'movie' AND year IS NOT NULL
GROUP BY decade
ORDER BY decade
|> BAR(decade, films)`,
      },
      {
        label: "Watch calendar",
        sql: `SELECT date(watched_at) AS day, count(*) AS plays
FROM watch_history
WHERE is_backfill = 0 AND watched_at IS NOT NULL
GROUP BY day
|> CALENDAR(day, plays)`,
      },
    ],
  },
  {
    title: "Code and writing",
    presets: [
      {
        label: "Commits calendar",
        sql: `SELECT date, count
FROM contributions
WHERE source = 'github'
|> CALENDAR(date, count)`,
      },
      {
        label: "Commits per year",
        sql: `SELECT year(date) AS year, sum(count) AS commits
FROM contributions
WHERE source = 'github'
GROUP BY year
ORDER BY year
|> BAR(year, commits)`,
      },
      {
        label: "Posts",
        sql: `SELECT title, published_at, tags
FROM posts
ORDER BY published_at DESC`,
      },
      {
        label: "Most liked thoughts",
        sql: `SELECT published_at, text, likes, reposts, images
FROM thoughts
WHERE is_reply = 0
ORDER BY likes DESC
LIMIT 15`,
      },
    ],
  },
];

export const PRESETS: Preset[] = PRESET_GROUPS.flatMap(
  (group) => group.presets,
);
