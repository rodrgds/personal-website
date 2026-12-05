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
        label: "This year so far",
        description:
          "How much of the year has gone, and on how many of those days I trained, coded, walked and slept enough.",
        sql: `WITH year AS (
  SELECT strftime('%Y', 'now') || '-01-01' AS start,
    CAST(julianday('now') - julianday(strftime('%Y', 'now') || '-01-01') AS INTEGER) + 1 AS days,
    CAST(julianday((strftime('%Y', 'now') + 1) || '-01-01')
      - julianday(strftime('%Y', 'now') || '-01-01') AS INTEGER) AS length
)
SELECT 'Year gone' AS measure, days AS done, length AS out_of FROM year
UNION ALL
SELECT 'Trained', count(DISTINCT date(started_at)), (SELECT days FROM year)
FROM workouts WHERE started_at >= (SELECT start FROM year)
UNION ALL
SELECT 'Pushed code', count(*), (SELECT days FROM year)
FROM contributions
WHERE source = 'github' AND count > 0 AND date >= (SELECT start FROM year)
UNION ALL
SELECT '8,000+ steps',
  count(*) FILTER (WHERE steps >= 8000), count(*)
FROM health_days WHERE steps IS NOT NULL AND date >= (SELECT start FROM year)
UNION ALL
SELECT '7+ hours of sleep',
  count(*) FILTER (WHERE sleep_minutes >= 420), count(*)
FROM health_days WHERE sleep_minutes IS NOT NULL AND date >= (SELECT start FROM year)
|> PROGRESS(measure, done, out_of)`,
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
        sql: `SELECT strftime('%Y-%m', date) AS month, github AS commits,
  gym_minutes AS "gym min", steps, songs,
  round(sleep_minutes / 60.0, 1) AS "sleep h"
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
        label: "Artists, packed",
        description: "My 40 most played artists, each circle sized by plays.",
        sql: `SELECT artist, count(*) AS plays
FROM scrobbles
GROUP BY artist
ORDER BY plays DESC
LIMIT 40
|> BUBBLES(artist, plays)`,
      },
      {
        label: "Artists I kept",
        description:
          "Artists I played 10+ times in 2024, 2025 and 2026, and how many stayed from year to year.",
        sql: `SELECT year(played_at) AS year, artist
FROM scrobbles
WHERE played_at >= '2024'
GROUP BY year, artist
HAVING count(*) >= 10
|> VENN(year, artist)`,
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
SELECT cover, artist, track AS song, plays
FROM ranked
WHERE rn = 1 AND artist_plays >= 50
ORDER BY 1.0 * plays / artist_plays DESC, artist_plays DESC`,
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
        label: "Music by hour",
        description:
          "Songs played in each hour of the day (UTC, Lisbon time in winter), round the clock.",
        sql: `WITH RECURSIVE hours(h) AS (
  SELECT 0 UNION ALL SELECT h + 1 FROM hours WHERE h < 23
)
SELECT printf('%02d', h) AS hour, count(s.played_at) AS songs
FROM hours
LEFT JOIN scrobbles AS s ON CAST(strftime('%H', s.played_at) AS INTEGER) = h
GROUP BY h
ORDER BY h
|> RADIAL(hour, songs)`,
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
        label: "Genres I play",
        description:
          "Plays of each song's strongest MusicBrainz genre, grouped into broad families. Songs MusicBrainz has no genre for are left out.",
        sql: `SELECT s.genre, count(*) AS plays, s.genre_family AS family
FROM scrobbles c
JOIN songs s ON s.id = c.song_id
WHERE s.genre IS NOT NULL
GROUP BY s.genre, s.genre_family
ORDER BY plays DESC
LIMIT 30
|> TREEMAP(genre, plays, family)`,
      },
      {
        label: "Genres over the years",
        description:
          "Plays a month of the six biggest genre families, among songs with a genre.",
        sql: `WITH plays AS (
  SELECT month(c.played_at) AS month, s.genre_family AS family
  FROM scrobbles c
  JOIN songs s ON s.id = c.song_id
  WHERE s.genre_family IS NOT NULL AND s.genre_family <> 'other'
),
top AS (
  SELECT family FROM plays GROUP BY family ORDER BY count(*) DESC LIMIT 6
),
months AS (SELECT DISTINCT month FROM plays)
-- Every month for every family, so a quiet month thins the band to nothing.
SELECT m.month, t.family,
  (SELECT count(*) FROM plays p WHERE p.month = m.month AND p.family = t.family) AS plays
FROM months m
CROSS JOIN top t
ORDER BY m.month
|> STREAM(month, family, plays, years)`,
      },
      {
        label: "What I lift to",
        description:
          "Each genre family's share of songs played during a workout and at any other time, since I started logging workouts. Families under 5% are left out.",
        sql: `WITH plays AS (
  SELECT s.genre_family AS family,
    CASE WHEN EXISTS (
      SELECT 1 FROM workouts w
      WHERE c.played_at BETWEEN w.started_at AND w.ended_at
    ) THEN 'at the gym' ELSE 'other times' END AS time
  FROM scrobbles c
  JOIN songs s ON s.id = c.song_id
  WHERE s.genre_family IS NOT NULL
    AND c.played_at >= (SELECT min(started_at) FROM workouts)
)
SELECT * FROM (
  SELECT family, time,
    round(100.0 * count(*) / sum(count(*)) OVER (PARTITION BY time), 1) AS share_pct
  FROM plays
  GROUP BY family, time
)
WHERE share_pct >= 5
ORDER BY family, time
|> COLUMNS(family, time, share_pct)`,
      },
      {
        label: "When my songs came out",
        description:
          "Plays by the decade each song was first released, for songs MusicBrainz knows.",
        sql: `SELECT (s.release_year / 10 * 10) || 's' AS decade, count(*) AS plays
FROM scrobbles c
JOIN songs s ON s.id = c.song_id
WHERE s.release_year IS NOT NULL
GROUP BY decade
ORDER BY decade
|> BAR(decade, plays)`,
      },
      {
        label: "Where the artists are from",
        description:
          "Plays by the country of each song's artist, for songs MusicBrainz knows.",
        sql: `SELECT CASE
    WHEN s.artist_area IN ('England', 'Scotland', 'Wales', 'Northern Ireland')
      THEN 'United Kingdom'
    ELSE s.artist_area
  END AS country,
  count(*) AS plays
FROM scrobbles c
JOIN songs s ON s.id = c.song_id
WHERE s.artist_area IS NOT NULL
GROUP BY country
ORDER BY plays DESC
LIMIT 12
|> BAR(country, plays)`,
      },
      {
        label: "Recently played",
        description: "Latest songs played, with cover art.",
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
        label: "Stronger since I started",
        description:
          "Estimated 1-rep max (weight × (1 + reps / 30)) in each lift's last month against its first, for lifts done on 15 days or more.",
        sql: `WITH sets AS (
  SELECT exercise, started_at, weight_kg * (1 + reps / 30.0) AS one_rep_max
  FROM workout_sets
  WHERE set_type <> 'warmup' AND weight_kg > 0 AND reps BETWEEN 1 AND 12
),
span AS (
  SELECT exercise, min(started_at) AS first, max(started_at) AS last,
    count(DISTINCT date(started_at)) AS days
  FROM sets GROUP BY exercise
),
early AS (
  SELECT exercise, max(one_rep_max) AS kg FROM sets JOIN span USING (exercise)
  WHERE started_at < datetime(first, '+30 days') GROUP BY exercise
),
late AS (
  SELECT exercise, max(one_rep_max) AS kg FROM sets JOIN span USING (exercise)
  WHERE started_at > datetime(last, '-30 days') GROUP BY exercise
)
SELECT exercise, round(100.0 * (late.kg - early.kg) / early.kg) AS stronger_pct
FROM early JOIN late USING (exercise) JOIN span USING (exercise)
WHERE days >= 15 AND last > date('now', '-120 days') AND late.kg > early.kg
ORDER BY stronger_pct DESC
|> BAR(exercise, stronger_pct)`,
      },
      {
        label: "Records each month",
        description:
          "Days a lift beat its best estimated 1-rep max so far, by body part. Still climbing?",
        sql: `WITH best AS (
  SELECT exercise, primary_muscle, date(started_at) AS day,
    max(weight_kg * (1 + reps / 30.0)) AS kg
  FROM workout_sets
  WHERE set_type <> 'warmup' AND weight_kg > 0 AND reps BETWEEN 1 AND 12
  GROUP BY exercise, day
),
records AS (
  SELECT b.primary_muscle, b.day
  FROM best b
  WHERE b.kg > (SELECT max(kg) FROM best p WHERE p.exercise = b.exercise AND p.day < b.day)
)
SELECT month(day) AS month,
  CASE
    WHEN primary_muscle IN ('quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors') THEN 'legs'
    WHEN primary_muscle IN ('abdominals', 'lower_back') THEN 'core'
    ELSE 'upper body'
  END AS body_part,
  count(*) AS records
FROM records
GROUP BY month, body_part
ORDER BY month
|> COLUMNS(month, body_part, records, stacked)`,
      },
      {
        label: "Sets per muscle a week",
        description:
          "Working sets a week per muscle over the last four weeks, against the usual 10 for growth.",
        sql: `SELECT replace(primary_muscle, '_', ' ') AS muscle,
  round(count(*) / 4.0, 1) AS sets_per_week, 10 AS target
FROM workout_sets
WHERE set_type <> 'warmup' AND started_at >= date('now', '-28 days')
  AND primary_muscle NOT IN ('cardio', 'full_body', 'other')
GROUP BY muscle
ORDER BY sets_per_week DESC
|> PROGRESS(muscle, sets_per_week, target)`,
      },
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
        label: "Muscles: last 30 days vs before",
        description:
          "Working sets per muscle in the last 30 days next to the 30 days before.",
        sql: `SELECT primary_muscle AS muscle,
  CASE WHEN started_at >= days_ago(30) THEN 'Last 30 days' ELSE '30 days before' END AS period,
  count(*) AS sets
FROM workout_sets
WHERE started_at >= days_ago(60) AND set_type != 'warmup'
GROUP BY muscle, period
ORDER BY sum(count(*)) OVER (PARTITION BY primary_muscle) DESC, period
|> COLUMNS(muscle, period, sets, grouped)`,
      },
      {
        label: "Training mix by month",
        description:
          "Each month's working sets split by muscle, as shares: the seven most trained muscles and the rest.",
        sql: `WITH top AS (
  SELECT primary_muscle FROM workout_sets
  WHERE set_type != 'warmup'
  GROUP BY primary_muscle ORDER BY count(*) DESC LIMIT 7
)
SELECT month(started_at) AS month,
  CASE WHEN primary_muscle IN (SELECT primary_muscle FROM top)
    THEN primary_muscle ELSE 'other' END AS muscle,
  count(*) AS sets
FROM workout_sets
WHERE set_type != 'warmup'
GROUP BY month, muscle
ORDER BY month
|> COLUMNS(month, muscle, sets, percent)`,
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
SELECT min(day) AS started, max(day) AS ended, count(*) AS days
FROM grouped
GROUP BY grp
HAVING days >= 3
ORDER BY days DESC, started DESC`,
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
        sql: `SELECT exercise, max(weight_kg) AS "max kg",
  round(max(weight_kg * (1 + reps / 30.0)), 1) AS "1RM kg",
  count(*) AS sets
FROM workout_sets
WHERE set_type IN ('normal', 'failure') AND weight_kg > 0
GROUP BY exercise
HAVING sets >= 20
ORDER BY 3 DESC`,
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
        label: "Every lift, getting stronger",
        description:
          "Each session's best estimated 1-rep max on a lift, as a share of that lift's best in its first two weeks, by weeks since I started it. Lifts done in 30 sessions or more.",
        sql: `WITH sessions AS (
  SELECT exercise, date(started_at) AS day,
    max(weight_kg * (1 + reps / 30.0)) AS one_rep_max
  FROM workout_sets
  WHERE set_type IN ('normal', 'failure') AND weight_kg > 0 AND reps BETWEEN 1 AND 12
  GROUP BY exercise, day
),
lifts AS (
  SELECT exercise, min(day) AS first_day FROM sessions
  GROUP BY exercise HAVING count(*) >= 30
),
start AS (
  -- The best of each lift's first two weeks, so one light first day is not the baseline.
  SELECT l.exercise, l.first_day, max(s.one_rep_max) AS first_max
  FROM lifts l JOIN sessions s USING (exercise)
  WHERE s.day < date(l.first_day, '+14 days')
  GROUP BY l.exercise
)
SELECT round((julianday(s.day) - julianday(l.first_day)) / 7, 1) AS weeks_in,
  round(100.0 * s.one_rep_max / l.first_max) AS pct_of_first,
  s.exercise AS lift
FROM sessions s
JOIN start l USING (exercise)
|> SCATTER(weeks_in, pct_of_first, lift)`,
      },
      {
        label: "Weight lifted vs length",
        description:
          "Total kg lifted against workout length, for sessions with weights.",
        sql: `SELECT w.title, w.duration_minutes AS minutes,
  round(sum(s.weight_kg * s.reps)) AS kg_lifted
FROM workouts AS w
JOIN workout_sets AS s ON s.workout_id = w.id
WHERE s.set_type != 'warmup' AND w.duration_minutes BETWEEN 10 AND 200
GROUP BY w.id
-- Cardio and bodyweight sessions lift next to nothing.
HAVING kg_lifted >= 500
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
        sql: `SELECT CASE WHEN gym_minutes > 0 THEN 'Gym day' ELSE 'Rest day' END AS day,
  count(*) AS days,
  round(avg(steps)) AS "avg steps",
  round(avg(sleep_minutes) / 60.0, 2) AS "avg sleep h"
FROM daily_activity
WHERE steps IS NOT NULL AND sleep_minutes IS NOT NULL
GROUP BY 1`,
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
        description:
          "How daily steps spread on each day of the week: median, middle half and outliers.",
        sql: `SELECT weekday(date) AS day, steps
FROM health_days
WHERE steps > 0
|> BOX(day, steps)`,
      },
      {
        label: "Sleep per night",
        description: "Hours slept a night, averaged over each week.",
        // Week by week, not a rolling average, which would give each night
        // away from the one before.
        sql: `SELECT min(date) AS week, round(avg(sleep_minutes / 60.0), 2) AS hours
FROM health_days
WHERE sleep_minutes IS NOT NULL
GROUP BY week(date)
ORDER BY week
|> LINE(week, hours, months)`,
      },
      {
        label: "Bedtime clock",
        description:
          "The hour I fell asleep, in Lisbon time, over every night tracked.",
        sql: `WITH RECURSIVE hours(h) AS (
  SELECT 0 UNION ALL SELECT h + 1 FROM hours WHERE h < 23
),
-- Lisbon is UTC in winter and UTC+1 from the last Sunday of March to
-- the last Sunday of October.
nights AS (
  SELECT datetime(started_at, CASE
      WHEN started_at >= date(substr(started_at, 1, 4) || '-03-25', 'weekday 0') || 'T01:00'
        AND started_at < date(substr(started_at, 1, 4) || '-10-25', 'weekday 0') || 'T01:00'
      THEN '+1 hour' ELSE '+0 hours' END) AS bed
  FROM sleep_sessions
  WHERE minutes >= 180
)
SELECT printf('%02d', h) AS hour, count(bed) AS nights
FROM hours
LEFT JOIN nights ON CAST(strftime('%H', bed) AS INTEGER) = h
GROUP BY h
ORDER BY h
|> RADIAL(hour, nights)`,
      },
      {
        label: "Sleep by weekday",
        description:
          "Hours slept by the night's weekday (the day I woke up): median, middle half and outliers.",
        sql: `SELECT weekday(date) AS night, round(sleep_minutes / 60.0, 2) AS hours
FROM health_days
WHERE sleep_minutes >= 180
|> BOX(night, hours)`,
      },
      {
        label: "Later to bed, less sleep",
        description:
          "Bedtime against hours slept: each hour later costs sleep.",
        sql: `WITH nights AS (
  SELECT date, minutes / 60.0 AS hours,
    datetime(started_at, CASE
      WHEN started_at >= date(substr(started_at, 1, 4) || '-03-25', 'weekday 0') || 'T01:00'
        AND started_at < date(substr(started_at, 1, 4) || '-10-25', 'weekday 0') || 'T01:00'
      THEN '+1 hour' ELSE '+0 hours' END) AS bed
  FROM sleep_sessions
  WHERE minutes >= 180
)
-- Hours from midnight: -1.5 is 22:30, 1 is 01:00.
SELECT round((julianday(bed) - julianday(date(bed, '+12 hours'))) * 24, 2) AS bedtime,
  round(hours, 2) AS hours_slept, date
FROM nights
|> SCATTER(bedtime, hours_slept, date)`,
      },
      {
        label: "Resting heart rate",
        description: "Weekly average resting heart rate, in beats per minute.",
        sql: `SELECT min(date) AS week, round(avg(resting_hr), 1) AS resting_bpm
FROM health_days
WHERE resting_hr IS NOT NULL
GROUP BY week(date)
ORDER BY week
|> LINE(week, resting_bpm, months)`,
      },
      {
        label: "Good days",
        description:
          "Days this year I trained, walked 8,000+ steps or slept 7+ hours, and how often they overlap.",
        sql: `SELECT 'Trained' AS habit, date(started_at) AS day
FROM workouts
WHERE started_at >= strftime('%Y', 'now')
UNION
SELECT '8k+ steps', date FROM health_days
WHERE steps >= 8000 AND date >= strftime('%Y', 'now')
UNION
SELECT '7h+ sleep', date FROM health_days
WHERE sleep_minutes >= 420 AND date >= strftime('%Y', 'now')
|> VENN(habit, day)`,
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
    title: "Weather",
    presets: [
      {
        label: "What rain changes",
        description:
          "An average day with some rain (0.5 to 5 mm) or a rainy one (5 mm or more) in Porto, as a share of a dry day, since March 2025.",
        sql: `WITH days AS (
  SELECT CASE WHEN rain_mm < 0.5 THEN '1 dry' WHEN rain_mm < 5 THEN '2 some rain' ELSE '3 rainy' END AS weather,
    steps, songs, github, plays, gym_minutes
  FROM daily_activity
  WHERE date >= '2025-03-01' AND rain_mm IS NOT NULL
),
measures AS (
  SELECT weather, 'steps' AS measure, avg(steps) AS value FROM days GROUP BY weather
  UNION ALL SELECT weather, 'songs', avg(songs) FROM days GROUP BY weather
  UNION ALL SELECT weather, 'commits', avg(github) FROM days GROUP BY weather
  UNION ALL SELECT weather, 'TV plays', avg(plays) FROM days GROUP BY weather
  UNION ALL SELECT weather, 'gym', avg(gym_minutes) FROM days GROUP BY weather
)
SELECT m.measure, substr(m.weather, 3) AS weather,
  round(100.0 * m.value / d.value) AS pct_of_a_dry_day
FROM measures m
JOIN measures d ON d.measure = m.measure AND d.weather = '1 dry'
ORDER BY m.measure, m.weather
|> COLUMNS(measure, weather, pct_of_a_dry_day)`,
      },
      {
        label: "Warmer days, more walking",
        description: "Steps against the day's highest temperature in Porto.",
        // Whole degrees and no dates, so a day's steps can't be found from
        // the weather that day.
        sql: `SELECT round(temp_max_c) AS temp_max_c, steps
FROM daily_activity
WHERE steps IS NOT NULL AND temp_max_c IS NOT NULL
|> SCATTER(temp_max_c, steps)`,
      },
      {
        label: "What goes with what",
        description:
          "How each daily measure moves with the others since the phone started counting (December 2025).",
        sql: `SELECT steps, sleep_minutes AS sleep, resting_hr AS heart_rate,
  gym_minutes AS gym, songs, github AS commits, plays AS tv,
  round(temp_max_c) AS temperature, round(rain_mm) AS rain
FROM daily_activity
WHERE date >= '2025-12-19'
|> CORRELATE()`,
      },
    ],
  },
  {
    title: "Movies & TV",
    presets: [
      {
        label: "Recently watched posters",
        description: "The last twelve movies and shows I watched.",
        sql: `SELECT coalesce(show_title, title) AS title, max(poster_url) AS poster_url
FROM watch_history
WHERE poster_url IS NOT NULL AND watched_at IS NOT NULL
GROUP BY 1
ORDER BY max(watched_at) DESC
LIMIT 12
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
        label: "What I watch each month",
        description:
          "Hours of films and shows watched per month since 2023, from TMDB runtimes (days logged in bulk left out).",
        sql: `SELECT month(watched_at) AS month,
  CASE kind WHEN 'movie' THEN 'films' ELSE 'shows' END AS kind,
  round(sum(runtime_minutes) / 60.0, 1) AS hours
FROM watch_history
WHERE is_backfill = 0 AND watched_at >= '2023'
GROUP BY month, kind
ORDER BY month
|> COLUMNS(month, kind, hours, stacked)`,
      },
      {
        label: "Hours by genre",
        description:
          "Every hour watched, under each film or show's main TMDB genre.",
        sql: `SELECT t.genre, round(sum(w.runtime_minutes * w.plays) / 60.0) AS hours,
  CASE t.kind WHEN 'movie' THEN 'films' ELSE 'shows' END AS kind
FROM watch_history w
JOIN titles t ON t.id = w.title_id
WHERE t.genre IS NOT NULL
GROUP BY t.genre, t.kind
ORDER BY hours DESC
|> TREEMAP(genre, hours, kind)`,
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
          "Kilobytes of code per language across my original public GitHub repos, as shares of the whole.",
        sql: `SELECT l.language, round(sum(l.bytes) / 1024.0) AS kb
FROM repo_languages AS l
JOIN repos AS r ON r.name = l.repo
WHERE r.is_fork = 0
GROUP BY l.language
ORDER BY kb DESC
|> TREEMAP(language, kb)`,
      },
      {
        label: "What I worked on",
        description:
          "Weekly public commits this year for my eight busiest repos, as a stream: projects start, peak and fade.",
        sql: `WITH top AS (
  SELECT repo FROM commits
  WHERE committed_at >= strftime('%Y', 'now')
  GROUP BY repo ORDER BY count(*) DESC LIMIT 8
),
weekly AS (
  SELECT week(committed_at) AS week, repo, count(*) AS commits
  FROM commits
  WHERE committed_at >= strftime('%Y', 'now') AND repo IN (SELECT repo FROM top)
  GROUP BY week, repo
),
weeks AS (
  SELECT week, min(date(committed_at)) AS day
  FROM (SELECT week(committed_at) AS week, committed_at FROM commits
    WHERE committed_at >= strftime('%Y', 'now'))
  GROUP BY week
)
-- Every week for every repo, so quiet weeks thin the band to nothing.
SELECT w.day AS week, t.repo, coalesce(c.commits, 0) AS commits
FROM weeks AS w
CROSS JOIN top AS t
LEFT JOIN weekly AS c ON c.week = w.week AND c.repo = t.repo
ORDER BY w.day
|> STREAM(week, repo, commits, months)`,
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
SELECT min(day) AS started, max(day) AS ended, count(*) AS days
FROM grouped
GROUP BY grp
HAVING days >= 5
ORDER BY days DESC, started DESC`,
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
        label: "Words I post",
        description:
          "The words I use most on Bluesky, split out of every post with a recursive query.",
        sql: `WITH RECURSIVE words(word, rest) AS (
  SELECT '', lower(replace(replace(replace(replace(replace(replace(replace(
    text, char(10), ' '), '.', ' '), ',', ' '), '!', ' '), '?', ' '), ':', ' '), '"', ' ')) || ' '
  FROM thoughts
  WHERE is_reply = 0
  UNION ALL
  SELECT substr(rest, 1, instr(rest, ' ') - 1), substr(rest, instr(rest, ' ') + 1)
  FROM words
  WHERE rest != ''
),
common(word) AS (VALUES
  ('just'), ('your'), ('that'), ('with'), ('this'), ('have'), ('it''s'),
  ('really'), ('don''t'), ('more'), ('what'), ('than'), ('still'), ('know'),
  ('from'), ('about'), ('will'), ('when'), ('they'), ('only'), ('should'),
  ('them'), ('make'), ('right'), ('like'), ('every'), ('much'), ('i''ve'),
  ('been'), ('because'), ('something'), ('into'), ('want'), ('there'),
  ('think'), ('most'), ('might'), ('basically'), ('you''re'), ('things'),
  ('next'), ('even'), ('doesn''t'), ('that''s'), ('thing'), ('please'),
  ('also'), ('some'), ('then'), ('their'), ('would'), ('could'), ('very'),
  ('here'), ('were'), ('which'), ('these'), ('those'), ('i''m'), ('can''t'),
  ('it’s'), ('don’t'), ('i’m'), ('that’s'), ('other'), ('over'), ('after'),
  ('actually'), ('need'), ('feels'), ('using'), ('getting'), ('going'),
  ('you''ll'), ('isn''t'), ('while'), ('does'), ('where'), ('being'),
  ('else'), ('ever'), ('well'), ('same'), ('without'), ('sometimes'),
  ('already'), ('enough'), ('doing'), ('makes'), ('stuff'), ('never')
)
SELECT word, count(*) AS uses
FROM words
WHERE length(word) >= 4
  AND word NOT LIKE 'http%' AND word NOT LIKE '@%'
  AND word NOT IN (SELECT word FROM common)
GROUP BY word
ORDER BY uses DESC
LIMIT 80
|> WORDS(word, uses)`,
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
