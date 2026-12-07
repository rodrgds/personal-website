import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

const CV_CHILDREN = [
  'cv_entries_bullets',
  'cv_entries_activities',
  'cv_entries_texts',
  'cv_entries_rels',
  'payload_locked_documents_rels',
]

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`_cv_entries_v_version_bullets\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`text\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_cv_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_bullets_order_idx\` ON \`_cv_entries_v_version_bullets\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_bullets_parent_id_idx\` ON \`_cv_entries_v_version_bullets\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_cv_entries_v_version_activities\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`text\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_cv_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_activities_order_idx\` ON \`_cv_entries_v_version_activities\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_activities_parent_id_idx\` ON \`_cv_entries_v_version_activities\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_cv_entries_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_kind\` text,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text,
  	\`version_name\` text,
  	\`version_short\` text,
  	\`version_tagline\` text,
  	\`version_blurb\` text,
  	\`version_role\` text,
  	\`version_area\` text,
  	\`version_org\` text,
  	\`version_org_short\` text,
  	\`version_employment_type\` text,
  	\`version_category\` text,
  	\`version_status\` text,
  	\`version_location\` text,
  	\`version_start_date\` text,
  	\`version_end_date\` text,
  	\`version_grade\` text,
  	\`version_grade_note\` text,
  	\`version_association\` text,
  	\`version_url\` text,
  	\`version_repo\` text,
  	\`version_demo_video\` text,
  	\`version_logo_id\` integer,
  	\`version_logo_size\` numeric,
  	\`version_image_id\` integer,
  	\`version_cover_id\` integer,
  	\`version_body\` text,
  	\`version_featured\` integer DEFAULT false,
  	\`version_hidden\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_deleted_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_parent_idx\` ON \`_cv_entries_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_kind_idx\` ON \`_cv_entries_v\` (\`version_kind\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_slug_idx\` ON \`_cv_entries_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_logo_idx\` ON \`_cv_entries_v\` (\`version_logo_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_image_idx\` ON \`_cv_entries_v\` (\`version_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_cover_idx\` ON \`_cv_entries_v\` (\`version_cover_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_updated_at_idx\` ON \`_cv_entries_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_created_at_idx\` ON \`_cv_entries_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version_deleted_at_idx\` ON \`_cv_entries_v\` (\`version_deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_version_version__status_idx\` ON \`_cv_entries_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_created_at_idx\` ON \`_cv_entries_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_updated_at_idx\` ON \`_cv_entries_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_latest_idx\` ON \`_cv_entries_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_autosave_idx\` ON \`_cv_entries_v\` (\`autosave\`);`)
  await db.run(sql`CREATE TABLE \`_cv_entries_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_cv_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_texts_order_parent\` ON \`_cv_entries_v_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_cv_entries_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`cv_entries_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_cv_entries_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`cv_entries_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_rels_order_idx\` ON \`_cv_entries_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_rels_parent_idx\` ON \`_cv_entries_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_rels_path_idx\` ON \`_cv_entries_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_cv_entries_v_rels_cv_entries_id_idx\` ON \`_cv_entries_v_rels\` (\`cv_entries_id\`);`)
  await db.run(sql`CREATE TABLE \`_cv_skills_v_version_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_cv_skills_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_items_order_idx\` ON \`_cv_skills_v_version_items\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_items_parent_id_idx\` ON \`_cv_skills_v_version_items\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_cv_skills_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_label\` text NOT NULL,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_deleted_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`cv_skills\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_parent_idx\` ON \`_cv_skills_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_version__order_idx\` ON \`_cv_skills_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_version_slug_idx\` ON \`_cv_skills_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_version_updated_at_idx\` ON \`_cv_skills_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_version_created_at_idx\` ON \`_cv_skills_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_version_version_deleted_at_idx\` ON \`_cv_skills_v\` (\`version_deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_created_at_idx\` ON \`_cv_skills_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_cv_skills_v_updated_at_idx\` ON \`_cv_skills_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_uses_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_name\` text NOT NULL,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text NOT NULL,
  	\`version_parent_id\` integer,
  	\`version_logo_id\` integer,
  	\`version_section\` text,
  	\`version_subsection\` text,
  	\`version_url\` text,
  	\`version_description\` text,
  	\`version_referral\` integer DEFAULT false,
  	\`version_hidden\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_deleted_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`uses\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_parent_id\`) REFERENCES \`uses\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_uses_v_parent_idx\` ON \`_uses_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version__order_idx\` ON \`_uses_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_slug_idx\` ON \`_uses_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_parent_idx\` ON \`_uses_v\` (\`version_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_logo_idx\` ON \`_uses_v\` (\`version_logo_id\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_section_idx\` ON \`_uses_v\` (\`version_section\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_updated_at_idx\` ON \`_uses_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_created_at_idx\` ON \`_uses_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_version_version_deleted_at_idx\` ON \`_uses_v\` (\`version_deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_created_at_idx\` ON \`_uses_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_uses_v_updated_at_idx\` ON \`_uses_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_faves_v_version_favorite_episodes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`number\` text,
  	\`title\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_faves_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_faves_v_version_favorite_episodes_order_idx\` ON \`_faves_v_version_favorite_episodes\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_favorite_episodes_parent_id_idx\` ON \`_faves_v_version_favorite_episodes\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_faves_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_kind\` text NOT NULL,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text NOT NULL,
  	\`version_title\` text NOT NULL,
  	\`version_creator\` text,
  	\`version_year\` text,
  	\`version_rating\` numeric DEFAULT 5 NOT NULL,
  	\`version_url\` text,
  	\`version_icon\` text,
  	\`version_image_id\` integer,
  	\`version_tmdb_id\` numeric,
  	\`version_comment\` text,
  	\`version_hidden\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_deleted_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`faves\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_faves_v_parent_idx\` ON \`_faves_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version__order_idx\` ON \`_faves_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_kind_idx\` ON \`_faves_v\` (\`version_kind\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_slug_idx\` ON \`_faves_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_image_idx\` ON \`_faves_v\` (\`version_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_updated_at_idx\` ON \`_faves_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_created_at_idx\` ON \`_faves_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_version_version_deleted_at_idx\` ON \`_faves_v\` (\`version_deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_created_at_idx\` ON \`_faves_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_faves_v_updated_at_idx\` ON \`_faves_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_faves_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_faves_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_faves_v_texts_order_parent\` ON \`_faves_v_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_socials_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version__order\` text,
  	\`version_label\` text NOT NULL,
  	\`version_generate_slug\` integer DEFAULT true,
  	\`version_slug\` text NOT NULL,
  	\`version_handle\` text NOT NULL,
  	\`version_url\` text NOT NULL,
  	\`version_logo_id\` integer,
  	\`version_primary\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_deleted_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`socials\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_socials_v_parent_idx\` ON \`_socials_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version__order_idx\` ON \`_socials_v\` (\`version__order\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version_slug_idx\` ON \`_socials_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version_logo_idx\` ON \`_socials_v\` (\`version_logo_id\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version_updated_at_idx\` ON \`_socials_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version_created_at_idx\` ON \`_socials_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_version_version_deleted_at_idx\` ON \`_socials_v\` (\`version_deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_created_at_idx\` ON \`_socials_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_socials_v_updated_at_idx\` ON \`_socials_v\` (\`updated_at\`);`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_cv_entries_bullets\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_cv_entries_bullets\`("_order", "_parent_id", "id", "text") SELECT "_order", "_parent_id", "id", "text" FROM \`cv_entries_bullets\`;`)
  await db.run(sql`DROP TABLE \`cv_entries_bullets\`;`)
  await db.run(sql`ALTER TABLE \`__new_cv_entries_bullets\` RENAME TO \`cv_entries_bullets\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`cv_entries_bullets_order_idx\` ON \`cv_entries_bullets\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_bullets_parent_id_idx\` ON \`cv_entries_bullets\` (\`_parent_id\`);`)
  // The rebuilt table copies these three, so they must exist first.
  await db.run(sql`ALTER TABLE \`cv_entries\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`cv_entries\` ADD \`deleted_at\` text;`)
  await db.run(sql`ALTER TABLE \`cv_entries\` ADD \`_status\` text DEFAULT 'draft';`)
  await db.run(sql`CREATE TABLE \`__new_cv_entries\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`kind\` text,
  	\`generate_slug\` integer DEFAULT true,
  	\`slug\` text,
  	\`name\` text,
  	\`short\` text,
  	\`tagline\` text,
  	\`blurb\` text,
  	\`role\` text,
  	\`area\` text,
  	\`org\` text,
  	\`org_short\` text,
  	\`employment_type\` text,
  	\`category\` text,
  	\`status\` text,
  	\`location\` text,
  	\`start_date\` text,
  	\`end_date\` text,
  	\`grade\` text,
  	\`grade_note\` text,
  	\`association\` text,
  	\`url\` text,
  	\`repo\` text,
  	\`demo_video\` text,
  	\`logo_id\` integer,
  	\`logo_size\` numeric,
  	\`image_id\` integer,
  	\`cover_id\` integer,
  	\`body\` text,
  	\`featured\` integer DEFAULT false,
  	\`hidden\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`deleted_at\` text,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_cv_entries\`("id", "kind", "generate_slug", "slug", "name", "short", "tagline", "blurb", "role", "area", "org", "org_short", "employment_type", "category", "status", "location", "start_date", "end_date", "grade", "grade_note", "association", "url", "repo", "demo_video", "logo_id", "logo_size", "image_id", "cover_id", "body", "featured", "hidden", "updated_at", "created_at", "deleted_at", "_status") SELECT "id", "kind", "generate_slug", "slug", "name", "short", "tagline", "blurb", "role", "area", "org", "org_short", "employment_type", "category", "status", "location", "start_date", "end_date", "grade", "grade_note", "association", "url", "repo", "demo_video", "logo_id", "logo_size", "image_id", "cover_id", "body", "featured", "hidden", "updated_at", "created_at", "deleted_at", "_status" FROM \`cv_entries\`;`)
  // Migrations run in a transaction, where foreign_keys=OFF does nothing,
  // so dropping cv_entries would cascade to the tables that point at it.
  // Keep their rows aside and put them back after the rebuild.
  for (const table of CV_CHILDREN) {
    await db.run(sql.raw(`CREATE TEMP TABLE \`keep_${table}\` AS SELECT * FROM \`${table}\`;`))
  }
  await db.run(sql`DROP TABLE \`cv_entries\`;`)
  await db.run(sql`ALTER TABLE \`__new_cv_entries\` RENAME TO \`cv_entries\`;`)
  await db.run(sql`CREATE INDEX \`cv_entries_kind_idx\` ON \`cv_entries\` (\`kind\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`cv_entries_slug_idx\` ON \`cv_entries\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_logo_idx\` ON \`cv_entries\` (\`logo_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_image_idx\` ON \`cv_entries\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_cover_idx\` ON \`cv_entries\` (\`cover_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_updated_at_idx\` ON \`cv_entries\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_created_at_idx\` ON \`cv_entries\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_deleted_at_idx\` ON \`cv_entries\` (\`deleted_at\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries__status_idx\` ON \`cv_entries\` (\`_status\`);`)
  for (const table of CV_CHILDREN) {
    await db.run(sql.raw(`DELETE FROM \`${table}\`;`))
    await db.run(sql.raw(`INSERT INTO \`${table}\` SELECT * FROM \`keep_${table}\`;`))
    await db.run(sql.raw(`DROP TABLE \`keep_${table}\`;`))
  }
  await db.run(sql`ALTER TABLE \`posts\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`posts\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`posts_deleted_at_idx\` ON \`posts\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`_posts_v\` ADD \`version_generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`_posts_v\` ADD \`version_deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`_posts_v_version_version_deleted_at_idx\` ON \`_posts_v\` (\`version_deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`cv_skills\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`cv_skills\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`cv_skills_deleted_at_idx\` ON \`cv_skills\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`uses\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`uses\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`uses_deleted_at_idx\` ON \`uses\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`faves\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`faves\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`faves_deleted_at_idx\` ON \`faves\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`socials\` ADD \`generate_slug\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`socials\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`socials_deleted_at_idx\` ON \`socials\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`media\` ADD \`deleted_at\` text;`)
  await db.run(sql`CREATE INDEX \`media_deleted_at_idx\` ON \`media\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`users\` ADD \`role\` text DEFAULT 'admin' NOT NULL;`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` ADD \`autosave\` integer;`)
  await db.run(sql`CREATE INDEX \`_homepage_v_autosave_idx\` ON \`_homepage_v\` (\`autosave\`);`)
  await backfill(db)
}

/** Data the new fields need: existing CV entries are live, existing slugs
 * stay as they are (a title edit must not move a page), the site's API
 * user gets the site role, and the long bio's age becomes an Age block. */
async function backfill(db: MigrateUpArgs['db']) {
  await db.run(sql`UPDATE \`cv_entries\` SET \`_status\` = 'published', \`generate_slug\` = false;`)
  for (const table of ['posts', 'cv_skills', 'uses', 'faves', 'socials']) {
    await db.run(sql.raw(`UPDATE \`${table}\` SET \`generate_slug\` = false;`))
  }
  await db.run(sql`UPDATE \`_posts_v\` SET \`version_generate_slug\` = false;`)
  await db.run(sql`UPDATE \`users\` SET \`role\` = 'site' WHERE \`email\` = 'site@rgo.pt';`)

  const rows = await db.all<{ id: number; about: string | null }>(
    sql`SELECT \`id\`, \`about\` FROM \`homepage\`;`,
  )
  for (const row of rows) {
    const about = withAgeBlock(row.about)
    if (about) await db.run(sql`UPDATE \`homepage\` SET \`about\` = ${about} WHERE \`id\` = ${row.id};`)
  }
  const versions = await db.all<{ id: number; about: string | null }>(
    sql`SELECT \`id\`, \`version_about\` AS \`about\` FROM \`_homepage_v\`;`,
  )
  for (const row of versions) {
    const about = withAgeBlock(row.about)
    if (about) {
      await db.run(sql`UPDATE \`_homepage_v\` SET \`version_about\` = ${about} WHERE \`id\` = ${row.id};`)
    }
  }
}

type LexicalNode = { type?: string; text?: string; children?: LexicalNode[]; [key: string]: unknown }

const AGE_SPAN = /<span id="age">\d+<\/span>/

/** The rich text with each `<span id="age">20</span>` in a text node
 * replaced by an Age inline block, or null when there is none. */
function withAgeBlock(json: string | null): string | null {
  if (!json || !json.includes('id=\\"age\\"')) return null
  // SAFETY: the column holds Lexical's editor state, a root node with children.
  const state = JSON.parse(json) as { root: LexicalNode }
  const visit = (node: LexicalNode) => {
    if (!node.children) return
    node.children = node.children.flatMap((child) => {
      visit(child)
      const match = child.type === 'text' && child.text ? AGE_SPAN.exec(child.text) : null
      if (!match || !child.text) return [child]
      const before = child.text.slice(0, match.index)
      const after = child.text.slice(match.index + match[0].length)
      const age = {
        type: 'inlineBlock',
        version: 1,
        fields: { id: crypto.randomUUID(), blockName: '', blockType: 'age' },
      }
      return [
        ...(before ? [{ ...child, text: before }] : []),
        age,
        ...(after ? [{ ...child, text: after }] : []),
      ]
    })
  }
  visit(state.root)
  return JSON.stringify(state)
}


export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_cv_entries_v_version_bullets\`;`)
  await db.run(sql`DROP TABLE \`_cv_entries_v_version_activities\`;`)
  await db.run(sql`DROP TABLE \`_cv_entries_v\`;`)
  await db.run(sql`DROP TABLE \`_cv_entries_v_texts\`;`)
  await db.run(sql`DROP TABLE \`_cv_entries_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_cv_skills_v_version_items\`;`)
  await db.run(sql`DROP TABLE \`_cv_skills_v\`;`)
  await db.run(sql`DROP TABLE \`_uses_v\`;`)
  await db.run(sql`DROP TABLE \`_faves_v_version_favorite_episodes\`;`)
  await db.run(sql`DROP TABLE \`_faves_v\`;`)
  await db.run(sql`DROP TABLE \`_faves_v_texts\`;`)
  await db.run(sql`DROP TABLE \`_socials_v\`;`)
  await db.run(sql`DROP INDEX \`posts_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`posts\` DROP COLUMN \`generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`posts\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`_posts_v_version_version_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`_posts_v\` DROP COLUMN \`version_generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`_posts_v\` DROP COLUMN \`version_deleted_at\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_cv_entries\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`kind\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`name\` text NOT NULL,
  	\`short\` text,
  	\`tagline\` text,
  	\`blurb\` text,
  	\`role\` text,
  	\`area\` text,
  	\`org\` text,
  	\`org_short\` text,
  	\`employment_type\` text,
  	\`category\` text,
  	\`status\` text,
  	\`location\` text,
  	\`start_date\` text NOT NULL,
  	\`end_date\` text,
  	\`grade\` text,
  	\`grade_note\` text,
  	\`association\` text,
  	\`url\` text,
  	\`repo\` text,
  	\`demo_video\` text,
  	\`logo_id\` integer,
  	\`logo_size\` numeric,
  	\`image_id\` integer,
  	\`cover_id\` integer,
  	\`body\` text,
  	\`featured\` integer DEFAULT false,
  	\`hidden\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_cv_entries\`("id", "kind", "slug", "name", "short", "tagline", "blurb", "role", "area", "org", "org_short", "employment_type", "category", "status", "location", "start_date", "end_date", "grade", "grade_note", "association", "url", "repo", "demo_video", "logo_id", "logo_size", "image_id", "cover_id", "body", "featured", "hidden", "updated_at", "created_at") SELECT "id", "kind", "slug", "name", "short", "tagline", "blurb", "role", "area", "org", "org_short", "employment_type", "category", "status", "location", "start_date", "end_date", "grade", "grade_note", "association", "url", "repo", "demo_video", "logo_id", "logo_size", "image_id", "cover_id", "body", "featured", "hidden", "updated_at", "created_at" FROM \`cv_entries\`;`)
  await db.run(sql`DROP TABLE \`cv_entries\`;`)
  await db.run(sql`ALTER TABLE \`__new_cv_entries\` RENAME TO \`cv_entries\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`cv_entries_kind_idx\` ON \`cv_entries\` (\`kind\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`cv_entries_slug_idx\` ON \`cv_entries\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_logo_idx\` ON \`cv_entries\` (\`logo_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_image_idx\` ON \`cv_entries\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_cover_idx\` ON \`cv_entries\` (\`cover_id\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_updated_at_idx\` ON \`cv_entries\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_created_at_idx\` ON \`cv_entries\` (\`created_at\`);`)
  await db.run(sql`DROP INDEX \`cv_skills_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`cv_skills\` DROP COLUMN \`generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`cv_skills\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`uses_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`uses\` DROP COLUMN \`generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`uses\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`faves_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`faves\` DROP COLUMN \`generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`faves\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`socials_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`socials\` DROP COLUMN \`generate_slug\`;`)
  await db.run(sql`ALTER TABLE \`socials\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`media_deleted_at_idx\`;`)
  await db.run(sql`ALTER TABLE \`media\` DROP COLUMN \`deleted_at\`;`)
  await db.run(sql`DROP INDEX \`_homepage_v_autosave_idx\`;`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` DROP COLUMN \`autosave\`;`)
  await db.run(sql`CREATE TABLE \`__new_cv_entries_bullets\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_cv_entries_bullets\`("_order", "_parent_id", "id", "text") SELECT "_order", "_parent_id", "id", "text" FROM \`cv_entries_bullets\`;`)
  await db.run(sql`DROP TABLE \`cv_entries_bullets\`;`)
  await db.run(sql`ALTER TABLE \`__new_cv_entries_bullets\` RENAME TO \`cv_entries_bullets\`;`)
  await db.run(sql`CREATE INDEX \`cv_entries_bullets_order_idx\` ON \`cv_entries_bullets\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`cv_entries_bullets_parent_id_idx\` ON \`cv_entries_bullets\` (\`_parent_id\`);`)
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`role\`;`)
}
