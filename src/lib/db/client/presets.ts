// Curated examples, grouped by topic. Every chart command has at least one,
// and each is checked against the real database to give a sensible result.

export interface Preset {
  label: string;
  description: string;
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
      {
        label: "Career timeline",
        description: "Work, university, and projects plotted across time.",
        sql: `SELECT coalesce(short, name) AS name, kind, start_date, end_date
FROM cv
WHERE kind IN ('experience', 'education', 'project')
ORDER BY start_date
|> TIMELINE(name, start_date, end_date, kind)`,
      },
      {
        label: "What I'm working on",
        description: "Everything currently active.",
        sql: "SELECT * FROM now",
      },
      {
        label: "Most intense days",
        description:
          "Days with the highest combined activity across code, gym, steps, and music.",
        sql: `SELECT date, github AS commits, gym_minutes, steps, songs,
  round(sleep_minutes / 60.0, 1) AS sleep_hrs
FROM daily_activity
WHERE github > 0 AND gym_minutes > 0 AND steps > 0
ORDER BY (github * 2 + gym_minutes + steps / 200 + songs) DESC`,
      },
      {
        label: "Projects",
        description: "Personal and university projects, newest first.",
        sql: `SELECT name, tagline, status, start_date, tags
FROM projects`,
      },
      {
        label: "Skills I use most",
        description:
          "Technologies and tools appearing most often across my CV.",
        sql: `SELECT tag.value AS skill, count(*) AS entries
FROM cv, json_each(cv.tags) AS tag
GROUP BY skill
ORDER BY entries DESC, skill
LIMIT 15
|> BAR(skill, entries)`,
      },
      {
        label: "What I use (tree)",
        description: "Hardware, apps, and self-hosted tools as a nested tree.",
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
      {
        label: "Favorites breakdown",
        description: "All saved favorites grouped by category.",
        sql: `SELECT kind, count(*) AS items
FROM faves
GROUP BY kind
ORDER BY items DESC
|> PIE(kind, items)`,
      },
      {
        label: "Favorite movies & shows",
        description: "Top-rated movies and shows as a poster wall.",
        sql: `SELECT image_url, title
FROM faves
WHERE kind IN ('movies', 'shows') AND image_url IS NOT NULL
ORDER BY rating DESC, sort
|> GALLERY(image_url, title)`,
      },
    ],
  },
  {
    title: "Music",
    presets: [
      {
        label: "2-week song obsessions",
        description:
          "Songs I replayed the most inside any single 14-day rolling window.",
        sql: `WITH w AS (
  SELECT artist, track, played_at, image_url,
    count(*) OVER (
      PARTITION BY artist, track
      ORDER BY julianday(played_at)
      RANGE BETWEEN CURRENT ROW AND 13 FOLLOWING
    ) AS plays
  FROM scrobbles
),
ranked AS (
  SELECT artist, track, plays,
    date(played_at) AS started,
    max(image_url) OVER (PARTITION BY artist, track) AS cover,
    row_number() OVER (PARTITION BY artist, track ORDER BY plays DESC, played_at) AS rn
  FROM w
)
SELECT track || ' — ' || artist || ' (' || started || ')' AS song,
  plays AS plays_in_14d,
  cover
FROM ranked
WHERE rn = 1
ORDER BY plays_in_14d DESC
LIMIT 15
|> BAR(song, plays_in_14d, cover)`,
      },
      {
        label: "Top artists this year",
        description: "Most played artists over the last 365 days.",
        sql: `SELECT artist, count(*) AS plays, max(image_url) AS cover
FROM scrobbles
WHERE played_at >= days_ago(365)
GROUP BY artist
ORDER BY plays DESC
LIMIT 15
|> BAR(artist, plays, cover)`,
      },
      {
        label: "Most played songs ever",
        description: "All-time most replayed tracks across 28,000+ plays.",
        sql: `SELECT track || ' — ' || artist AS song, count(*) AS plays, max(image_url) AS cover
FROM scrobbles
GROUP BY track, artist
ORDER BY plays DESC
LIMIT 15
|> BAR(song, plays, cover)`,
      },
      {
        label: "Top albums of all time",
        description: "Most played albums across my full listening history.",
        sql: `SELECT album || ' — ' || artist AS album, count(*) AS plays, max(image_url) AS cover
FROM scrobbles
WHERE album IS NOT NULL AND album != ''
GROUP BY album, artist
ORDER BY plays DESC
LIMIT 15
|> BAR(album, plays, cover)`,
      },
      {
        label: "Top artist each year",
        description: "My #1 most played artist in every year since 2022.",
        sql: `WITH yearly AS (
  SELECT year(played_at) AS year, artist, count(*) AS plays, max(image_url) AS cover
  FROM scrobbles
  GROUP BY year, artist
),
ranked AS (
  SELECT year, artist, plays, cover,
    row_number() OVER (PARTITION BY year ORDER BY plays DESC) AS rn
  FROM yearly
)
SELECT year || ' — ' || artist AS era, plays, cover
FROM ranked
WHERE rn = 1
ORDER BY year
|> BAR(era, plays, cover)`,
      },
      {
        label: "One-hit wonders",
        description:
          "Artists played 50+ times where a single song makes up almost all the plays.",
        sql: `WITH per_track AS (
  SELECT artist, track, count(*) AS plays, max(image_url) AS cover
  FROM scrobbles
  GROUP BY artist, track
),
ranked AS (
  SELECT artist, track, plays, cover,
    sum(plays) OVER (PARTITION BY artist) AS artist_plays,
    row_number() OVER (PARTITION BY artist ORDER BY plays DESC) AS rn
  FROM per_track
)
SELECT cover, artist, track AS top_song, plays AS song_plays, artist_plays,
  round(100.0 * plays / artist_plays, 1) AS share_pct
FROM ranked
WHERE rn = 1 AND artist_plays >= 50
ORDER BY share_pct DESC, artist_plays DESC`,
      },
      {
        label: "When I listen",
        description: "Listening density by day of week and hour of day.",
        sql: `SELECT weekday(played_at) AS day,
  strftime('%H', played_at) AS hour,
  count(*) AS songs
FROM scrobbles
GROUP BY day, hour
|> HEATMAP(hour, day, songs)`,
      },
      {
        label: "Songs per month",
        description: "Monthly listening volume over the years.",
        sql: `SELECT month(played_at) AS month, count(*) AS songs
FROM scrobbles
GROUP BY month
ORDER BY month
|> LINE(month, songs, years)`,
      },
      {
        label: "Recently played",
        description: "Latest songs played on Last.fm with cover art.",
        sql: `SELECT image_url AS cover, played_at, track, artist, album
FROM scrobbles
ORDER BY played_at DESC`,
      },
    ],
  },
  {
    title: "Gym",
    presets: [
      {
        label: "Muscles trained (30 days)",
        description: "Working sets per primary muscle over the last 30 days.",
        sql: `SELECT primary_muscle, count(*) AS sets
FROM workout_sets
WHERE started_at >= days_ago(30) AND set_type != 'warmup'
GROUP BY primary_muscle
|> MUSCLES(primary_muscle, sets)`,
      },
      {
        label: "Longest gym streaks",
        description:
          "Consecutive days with a workout logged (gaps-and-islands).",
        sql: `WITH days AS (
  SELECT DISTINCT date(started_at) AS day
  FROM workouts
),
grouped AS (
  SELECT day, date(day, '-' || row_number() OVER (ORDER BY day) || ' days') AS grp
  FROM days
)
SELECT min(day) AS started, max(day) AS ended, count(*) AS days_in_a_row
FROM grouped
GROUP BY grp
HAVING days_in_a_row >= 3
ORDER BY days_in_a_row DESC, started DESC`,
      },
      {
        label: "Monthly weight lifted",
        description: "Total tonnes (kg × reps) moved each month at the gym.",
        sql: `SELECT month(started_at) AS month,
  round(sum(weight_kg * reps) / 1000.0, 1) AS tonnes
FROM workout_sets
WHERE set_type != 'warmup' AND weight_kg > 0 AND reps > 0
GROUP BY month
ORDER BY month
|> LINE(month, tonnes, months)`,
      },
      {
        label: "Most trained exercises",
        description: "Exercises with the most logged working sets.",
        sql: `SELECT exercise, count(*) AS sets
FROM workout_sets
WHERE set_type != 'warmup'
GROUP BY exercise
ORDER BY sets DESC
LIMIT 15
|> BAR(exercise, sets)`,
      },
      {
        label: "Chest press progress",
        description:
          "Heaviest Chest Press (Machine) set per workout over time.",
        sql: `SELECT date(started_at) AS day, max(weight_kg) AS kg
FROM workout_sets
WHERE exercise = 'Chest Press (Machine)'
  AND set_type != 'warmup' AND weight_kg > 0
GROUP BY day
ORDER BY day
|> LINE(day, kg, months)`,
      },
      {
        label: "Strongest lifts",
        description:
          "Heaviest weight and estimated 1RM across exercises with 20+ sets.",
        sql: `SELECT exercise, max(weight_kg) AS max_kg,
  round(max(weight_kg * (1 + reps / 30.0)), 1) AS est_1rm_kg,
  count(*) AS sets
FROM workout_sets
WHERE set_type IN ('normal', 'failure') AND weight_kg > 0
GROUP BY exercise
HAVING sets >= 20
ORDER BY est_1rm_kg DESC`,
      },
      {
        label: "Gym calendar",
        description: "Every workout day shaded by total minutes trained.",
        sql: `SELECT date(started_at) AS day, sum(duration_minutes) AS minutes
FROM workouts
GROUP BY day
|> CALENDAR(day, minutes)`,
      },
      {
        label: "How long workouts take",
        description: "Distribution of workout session lengths in minutes.",
        sql: `SELECT duration_minutes
FROM workouts
WHERE duration_minutes BETWEEN 0 AND 120
|> HISTOGRAM(duration_minutes, 12)`,
      },
      {
        label: "Heavier means fewer reps",
        description: "Weight vs reps on Dumbbell Overhead Press.",
        sql: `SELECT weight_kg, reps, date(started_at) AS day
FROM workout_sets
WHERE exercise = 'Overhead Press (Dumbbell)'
  AND set_type IN ('normal', 'failure') AND weight_kg > 0
|> SCATTER(weight_kg, reps, day)`,
      },
      {
        label: "Weight lifted vs length",
        description: "Total kg lifted compared against workout duration.",
        sql: `SELECT w.title, w.duration_minutes AS minutes,
  round(sum(s.weight_kg * s.reps)) AS kg_lifted
FROM workouts AS w
JOIN workout_sets AS s ON s.workout_id = w.id
WHERE s.set_type != 'warmup' AND w.duration_minutes BETWEEN 10 AND 200
GROUP BY w.id
|> SCATTER(minutes, kg_lifted, title)`,
      },
      {
        label: "Last workout",
        description: "Every set from my most recent gym session.",
        sql: `SELECT exercise, primary_muscle, set_type, weight_kg, reps
FROM workout_sets
WHERE workout_id = (
  SELECT id FROM workouts ORDER BY started_at DESC LIMIT 1
)
ORDER BY exercise_index, set_index`,
      },
    ],
  },
  {
    title: "Health",
    presets: [
      {
        label: "Gym days vs rest days",
        description: "Average steps and sleep on workout days vs rest days.",
        sql: `SELECT CASE WHEN gym_minutes > 0 THEN 'Gym day' ELSE 'Rest day' END AS day_type,
  count(*) AS days,
  round(avg(steps)) AS avg_steps,
  round(avg(sleep_minutes) / 60.0, 2) AS avg_sleep_hrs
FROM daily_activity
WHERE steps IS NOT NULL AND sleep_minutes IS NOT NULL
GROUP BY day_type`,
      },
      {
        label: "Steps calendar",
        description: "Daily step counts across the full tracking range.",
        sql: `SELECT date, steps
FROM health_days
|> CALENDAR(date, steps)`,
      },
      {
        label: "Steps by weekday",
        description: "Average daily steps for each day of the week.",
        sql: `SELECT weekday(date) AS day, round(avg(steps)) AS avg_steps
FROM health_days
WHERE steps IS NOT NULL
GROUP BY day
ORDER BY strftime('%w', date, '-1 day')
|> BAR(day, avg_steps)`,
      },
      {
        label: "Sleep per night",
        description: "Hours slept each night over time.",
        sql: `SELECT date, round(sleep_minutes / 60.0, 1) AS hours
FROM health_days
WHERE sleep_minutes IS NOT NULL
ORDER BY date
|> LINE(date, hours, months)`,
      },
      {
        label: "How long I sleep",
        description: "Distribution of nightly sleep durations.",
        sql: `SELECT round(sleep_minutes / 60.0, 1) AS hours
FROM health_days
WHERE sleep_minutes IS NOT NULL
|> HISTOGRAM(hours, 12)`,
      },
    ],
  },
  {
    title: "Movies & TV",
    presets: [
      {
        label: "Recently watched posters",
        description: "Latest 24 movies and shows watched.",
        sql: `SELECT coalesce(show_title, title) AS title, max(poster_url) AS poster_url
FROM watch_history
WHERE poster_url IS NOT NULL AND watched_at IS NOT NULL
GROUP BY 1
ORDER BY max(watched_at) DESC
LIMIT 24
|> GALLERY(poster_url, title)`,
      },
      {
        label: "Most watched shows",
        description: "Top TV shows ranked by total episodes watched.",
        sql: `SELECT show_title AS show, count(*) AS episodes, max(poster_url) AS poster
FROM watch_history
WHERE kind = 'episode' AND show_title IS NOT NULL
GROUP BY show_title
ORDER BY episodes DESC
LIMIT 15
|> BAR(show, episodes, poster)`,
      },
      {
        label: "Movies by decade",
        description: "Watched films grouped by release decade.",
        sql: `SELECT ((year / 10) * 10) || 's' AS decade, count(*) AS films
FROM watch_history
WHERE kind = 'movie' AND year IS NOT NULL
GROUP BY decade
ORDER BY decade
|> BAR(decade, films)`,
      },
      {
        label: "Watch calendar",
        description: "Daily movies and episodes watched (excluding backfills).",
        sql: `SELECT date(watched_at) AS day, count(*) AS plays
FROM watch_history
WHERE is_backfill = 0 AND watched_at IS NOT NULL
GROUP BY day
|> CALENDAR(day, plays)`,
      },
    ],
  },
  {
    title: "Code & Writing",
    presets: [
      {
        label: "Languages I write",
        description:
          "Kilobytes of code per language across my original public GitHub repos.",
        sql: `SELECT l.language, round(sum(l.bytes) / 1024.0) AS kb
FROM repo_languages AS l
JOIN repos AS r ON r.name = l.repo
WHERE r.is_fork = 0
GROUP BY l.language
ORDER BY kb DESC
LIMIT 15
|> BAR(language, kb)`,
      },
      {
        label: "When I code",
        description:
          "Public GitHub commit times by day of week and hour of day (UTC).",
        sql: `SELECT weekday(committed_at) AS day,
  strftime('%H', committed_at) AS hour,
  count(*) AS commits
FROM commits
GROUP BY day, hour
|> HEATMAP(hour, day, commits)`,
      },
      {
        label: "Most active public repos",
        description: "Original public repositories ranked by commits authored.",
        sql: `SELECT repo, count(*) AS commits
FROM commits
GROUP BY repo
ORDER BY commits DESC
LIMIT 15
|> BAR(repo, commits)`,
      },
      {
        label: "Longest commit streaks",
        description: "Consecutive days with GitHub commits (gaps-and-islands).",
        sql: `WITH days AS (
  SELECT DISTINCT date AS day
  FROM contributions
  WHERE source = 'github' AND count > 0
),
grouped AS (
  SELECT day, date(day, '-' || row_number() OVER (ORDER BY day) || ' days') AS grp
  FROM days
)
SELECT min(day) AS started, max(day) AS ended, count(*) AS days_in_a_row
FROM grouped
GROUP BY grp
HAVING days_in_a_row >= 5
ORDER BY days_in_a_row DESC, started DESC`,
      },
      {
        label: "GitHub commits calendar",
        description: "Daily GitHub commit counts over the full history.",
        sql: `SELECT date, count
FROM contributions
WHERE source = 'github'
|> CALENDAR(date, count)`,
      },
      {
        label: "Commits per year",
        description: "Total GitHub commits per year.",
        sql: `SELECT year(date) AS year, sum(count) AS commits
FROM contributions
WHERE source = 'github'
GROUP BY year
ORDER BY year
|> BAR(year, commits)`,
      },
      {
        label: "Recent public commits",
        description:
          "Latest commits on public repos with lines added, removed, and files touched.",
        sql: `SELECT committed_at, repo, message, additions, deletions, changed_files
FROM commits
ORDER BY committed_at DESC`,
      },
      {
        label: "Public repos",
        description:
          "All original public GitHub repositories, most recently pushed first.",
        sql: `SELECT name, primary_language, stars, pushed_at, description, url
FROM repos
WHERE is_fork = 0
ORDER BY pushed_at DESC`,
      },
      {
        label: "Blog posts",
        description: "Published writings on this site.",
        sql: `SELECT title, published_at, tags
FROM posts
ORDER BY published_at DESC`,
      },
    ],
  },
];

export const PRESETS: Preset[] = PRESET_GROUPS.flatMap(
  (group) => group.presets,
);
