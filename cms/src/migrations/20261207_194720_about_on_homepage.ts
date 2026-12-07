import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

interface LexicalNode {
  type?: string
  fields?: { blockType?: string; body?: { root?: { children?: LexicalNode[] } } }
  children?: LexicalNode[]
}

/** The rich text with each Font sample replaced by its own content. */
function unwrapFontSamples(json: string): string {
  const unwrap = (nodes: LexicalNode[]): LexicalNode[] =>
    nodes.flatMap((node) =>
      node.type === "block" && node.fields?.blockType === "fontSample"
        ? unwrap(node.fields.body?.root?.children ?? [])
        : [node.children ? { ...node, children: unwrap(node.children) } : node],
    )
  // SAFETY: Payload wrote this column as Lexical JSON.
  const state = JSON.parse(json) as { root: LexicalNode }
  return JSON.stringify({ ...state, root: { ...state.root, children: unwrap(state.root.children ?? []) } })
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // The about page becomes the homepage's `about` field, in the live row and
  // in every saved version (the admin opens the newest version).
  await db.run(sql`ALTER TABLE \`homepage\` ADD \`about\` text;`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` ADD \`version_about\` text;`)
  await db.run(
    sql`UPDATE \`homepage\` SET \`about\` = (SELECT \`body\` FROM \`pages\` WHERE \`slug\` = 'about');`,
  )
  await db.run(
    sql`UPDATE \`_homepage_v\` SET \`version_about\` = (SELECT \`body\` FROM \`pages\` WHERE \`slug\` = 'about');`,
  )

  // The Font sample block is gone: its heading and text stay, in the post's
  // own font.
  for (const [table, column] of [
    ["posts", "body"],
    ["_posts_v", "version_body"],
  ] as const) {
    const rows = await db.all<{ id: number; body: string }>(
      sql`SELECT \`id\`, ${sql.raw(`\`${column}\``)} AS \`body\` FROM ${sql.raw(`\`${table}\``)} WHERE ${sql.raw(`\`${column}\``)} LIKE '%"fontSample"%'`,
    )
    for (const row of rows) {
      const body = unwrapFontSamples(row.body)
      await db.run(
        sql`UPDATE ${sql.raw(`\`${table}\``)} SET ${sql.raw(`\`${column}\``)} = ${body} WHERE \`id\` = ${row.id}`,
      )
    }
  }

  await db.run(sql`DROP TABLE \`pages\`;`)
  await db.run(sql`DROP TABLE \`_pages_v\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`posts_id\` integer,
  	\`cv_entries_id\` integer,
  	\`cv_skills_id\` integer,
  	\`uses_id\` integer,
  	\`faves_id\` integer,
  	\`socials_id\` integer,
  	\`media_id\` integer,
  	\`users_id\` integer,
  	\`data_sources_id\` text,
  	\`sync_runs_id\` text,
  	\`music_scrobbles_id\` text,
  	\`music_recordings_id\` text,
  	\`workouts_id\` text,
  	\`routines_id\` text,
  	\`exercise_templates_id\` text,
  	\`health_days_id\` text,
  	\`sleep_sessions_id\` text,
  	\`contributions_id\` text,
  	\`github_repos_id\` text,
  	\`github_commits_id\` text,
  	\`watch_history_id\` text,
  	\`tmdb_titles_id\` text,
  	\`weather_days_id\` text,
  	\`heart_rate_id\` text,
  	\`thoughts_id\` text,
  	\`payload_folders_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`cv_entries_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`cv_skills_id\`) REFERENCES \`cv_skills\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`uses_id\`) REFERENCES \`uses\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`faves_id\`) REFERENCES \`faves\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`socials_id\`) REFERENCES \`socials\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`data_sources_id\`) REFERENCES \`data_sources\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sync_runs_id\`) REFERENCES \`sync_runs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`music_scrobbles_id\`) REFERENCES \`music_scrobbles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`music_recordings_id\`) REFERENCES \`music_recordings\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`workouts_id\`) REFERENCES \`workouts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`routines_id\`) REFERENCES \`routines\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`exercise_templates_id\`) REFERENCES \`exercise_templates\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`health_days_id\`) REFERENCES \`health_days\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sleep_sessions_id\`) REFERENCES \`sleep_sessions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`contributions_id\`) REFERENCES \`contributions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`github_repos_id\`) REFERENCES \`github_repos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`github_commits_id\`) REFERENCES \`github_commits\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`watch_history_id\`) REFERENCES \`watch_history\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tmdb_titles_id\`) REFERENCES \`tmdb_titles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`weather_days_id\`) REFERENCES \`weather_days\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`heart_rate_id\`) REFERENCES \`heart_rate\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`thoughts_id\`) REFERENCES \`thoughts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`payload_folders_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "posts_id", "cv_entries_id", "cv_skills_id", "uses_id", "faves_id", "socials_id", "media_id", "users_id", "data_sources_id", "sync_runs_id", "music_scrobbles_id", "music_recordings_id", "workouts_id", "routines_id", "exercise_templates_id", "health_days_id", "sleep_sessions_id", "contributions_id", "github_repos_id", "github_commits_id", "watch_history_id", "tmdb_titles_id", "weather_days_id", "heart_rate_id", "thoughts_id", "payload_folders_id") SELECT "id", "order", "parent_id", "path", "posts_id", "cv_entries_id", "cv_skills_id", "uses_id", "faves_id", "socials_id", "media_id", "users_id", "data_sources_id", "sync_runs_id", "music_scrobbles_id", "music_recordings_id", "workouts_id", "routines_id", "exercise_templates_id", "health_days_id", "sleep_sessions_id", "contributions_id", "github_repos_id", "github_commits_id", "watch_history_id", "tmdb_titles_id", "weather_days_id", "heart_rate_id", "thoughts_id", "payload_folders_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_cv_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`cv_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_cv_skills_id_idx\` ON \`payload_locked_documents_rels\` (\`cv_skills_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_uses_id_idx\` ON \`payload_locked_documents_rels\` (\`uses_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faves_id_idx\` ON \`payload_locked_documents_rels\` (\`faves_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_socials_id_idx\` ON \`payload_locked_documents_rels\` (\`socials_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_data_sources_id_idx\` ON \`payload_locked_documents_rels\` (\`data_sources_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_sync_runs_id_idx\` ON \`payload_locked_documents_rels\` (\`sync_runs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_music_scrobbles_id_idx\` ON \`payload_locked_documents_rels\` (\`music_scrobbles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_music_recordings_id_idx\` ON \`payload_locked_documents_rels\` (\`music_recordings_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_workouts_id_idx\` ON \`payload_locked_documents_rels\` (\`workouts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_routines_id_idx\` ON \`payload_locked_documents_rels\` (\`routines_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_exercise_templates_id_idx\` ON \`payload_locked_documents_rels\` (\`exercise_templates_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_health_days_id_idx\` ON \`payload_locked_documents_rels\` (\`health_days_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_sleep_sessions_id_idx\` ON \`payload_locked_documents_rels\` (\`sleep_sessions_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_contributions_id_idx\` ON \`payload_locked_documents_rels\` (\`contributions_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_github_repos_id_idx\` ON \`payload_locked_documents_rels\` (\`github_repos_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_github_commits_id_idx\` ON \`payload_locked_documents_rels\` (\`github_commits_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_watch_history_id_idx\` ON \`payload_locked_documents_rels\` (\`watch_history_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_tmdb_titles_id_idx\` ON \`payload_locked_documents_rels\` (\`tmdb_titles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_weather_days_id_idx\` ON \`payload_locked_documents_rels\` (\`weather_days_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_heart_rate_id_idx\` ON \`payload_locked_documents_rels\` (\`heart_rate_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_thoughts_id_idx\` ON \`payload_locked_documents_rels\` (\`thoughts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_payload_folders_id_idx\` ON \`payload_locked_documents_rels\` (\`payload_folders_id\`);`)
}

/** Puts the tables back; the about text and font samples stay where up() moved them. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`pages\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`slug\` text,
  	\`title\` text,
  	\`description\` text,
  	\`body\` text,
  	\`image_id\` integer,
  	\`image_alt\` text,
  	\`image_caption\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`pages_slug_idx\` ON \`pages\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`pages_image_idx\` ON \`pages\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`pages_updated_at_idx\` ON \`pages\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`pages_created_at_idx\` ON \`pages\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`pages__status_idx\` ON \`pages\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`_pages_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_slug\` text,
  	\`version_title\` text,
  	\`version_description\` text,
  	\`version_body\` text,
  	\`version_image_id\` integer,
  	\`version_image_alt\` text,
  	\`version_image_caption\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_pages_v_parent_idx\` ON \`_pages_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_slug_idx\` ON \`_pages_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_image_idx\` ON \`_pages_v\` (\`version_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_updated_at_idx\` ON \`_pages_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_created_at_idx\` ON \`_pages_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version__status_idx\` ON \`_pages_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_created_at_idx\` ON \`_pages_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_updated_at_idx\` ON \`_pages_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_latest_idx\` ON \`_pages_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_autosave_idx\` ON \`_pages_v\` (\`autosave\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`pages_id\` integer REFERENCES pages(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`)
  await db.run(sql`ALTER TABLE \`homepage\` DROP COLUMN \`about\`;`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` DROP COLUMN \`version_about\`;`)
}
