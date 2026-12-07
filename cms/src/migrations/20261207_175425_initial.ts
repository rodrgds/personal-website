import { MigrateUpArgs, MigrateDownArgs, sql } from "@payloadcms/db-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`posts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`slug\` text,
  	\`description\` text,
  	\`body\` text,
  	\`published_at\` text,
  	\`unlisted\` integer DEFAULT false,
  	\`katex\` integer DEFAULT false,
  	\`cover_image_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`cover_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`posts_slug_idx\` ON \`posts\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`posts_published_at_idx\` ON \`posts\` (\`published_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`posts_cover_image_idx\` ON \`posts\` (\`cover_image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`posts_updated_at_idx\` ON \`posts\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`posts_created_at_idx\` ON \`posts\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`posts__status_idx\` ON \`posts\` (\`_status\`);`,
  );
  await db.run(sql`CREATE TABLE \`posts_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`posts_texts_order_parent\` ON \`posts_texts\` (\`order\`,\`parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`_posts_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_title\` text,
  	\`version_slug\` text,
  	\`version_description\` text,
  	\`version_body\` text,
  	\`version_published_at\` text,
  	\`version_unlisted\` integer DEFAULT false,
  	\`version_katex\` integer DEFAULT false,
  	\`version_cover_image_id\` integer,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_posts_v_parent_idx\` ON \`_posts_v\` (\`parent_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version_slug_idx\` ON \`_posts_v\` (\`version_slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version_published_at_idx\` ON \`_posts_v\` (\`version_published_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version_cover_image_idx\` ON \`_posts_v\` (\`version_cover_image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version_updated_at_idx\` ON \`_posts_v\` (\`version_updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version_created_at_idx\` ON \`_posts_v\` (\`version_created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_version_version__status_idx\` ON \`_posts_v\` (\`version__status\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_created_at_idx\` ON \`_posts_v\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_updated_at_idx\` ON \`_posts_v\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_latest_idx\` ON \`_posts_v\` (\`latest\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_posts_v_autosave_idx\` ON \`_posts_v\` (\`autosave\`);`,
  );
  await db.run(sql`CREATE TABLE \`_posts_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_posts_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_posts_v_texts_order_parent\` ON \`_posts_v_texts\` (\`order\`,\`parent_id\`);`,
  );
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
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`pages_slug_idx\` ON \`pages\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`pages_image_idx\` ON \`pages\` (\`image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`pages_updated_at_idx\` ON \`pages\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`pages_created_at_idx\` ON \`pages\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`pages__status_idx\` ON \`pages\` (\`_status\`);`,
  );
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
  `);
  await db.run(
    sql`CREATE INDEX \`_pages_v_parent_idx\` ON \`_pages_v\` (\`parent_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version_slug_idx\` ON \`_pages_v\` (\`version_slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version_image_idx\` ON \`_pages_v\` (\`version_image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version_updated_at_idx\` ON \`_pages_v\` (\`version_updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version_created_at_idx\` ON \`_pages_v\` (\`version_created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_version_version__status_idx\` ON \`_pages_v\` (\`version__status\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_created_at_idx\` ON \`_pages_v\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_updated_at_idx\` ON \`_pages_v\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_latest_idx\` ON \`_pages_v\` (\`latest\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_pages_v_autosave_idx\` ON \`_pages_v\` (\`autosave\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_entries_bullets\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_entries_bullets_order_idx\` ON \`cv_entries_bullets\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_bullets_parent_id_idx\` ON \`cv_entries_bullets\` (\`_parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_entries_activities\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_entries_activities_order_idx\` ON \`cv_entries_activities\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_activities_parent_id_idx\` ON \`cv_entries_activities\` (\`_parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_entries\` (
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
  `);
  await db.run(
    sql`CREATE INDEX \`cv_entries_kind_idx\` ON \`cv_entries\` (\`kind\`);`,
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`cv_entries_slug_idx\` ON \`cv_entries\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_logo_idx\` ON \`cv_entries\` (\`logo_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_image_idx\` ON \`cv_entries\` (\`image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_cover_idx\` ON \`cv_entries\` (\`cover_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_updated_at_idx\` ON \`cv_entries\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_created_at_idx\` ON \`cv_entries\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_entries_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_entries_texts_order_parent\` ON \`cv_entries_texts\` (\`order\`,\`parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_entries_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`cv_entries_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`cv_entries_id\`) REFERENCES \`cv_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_entries_rels_order_idx\` ON \`cv_entries_rels\` (\`order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_rels_parent_idx\` ON \`cv_entries_rels\` (\`parent_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_rels_path_idx\` ON \`cv_entries_rels\` (\`path\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_entries_rels_cv_entries_id_idx\` ON \`cv_entries_rels\` (\`cv_entries_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_skills_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`cv_skills\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_skills_items_order_idx\` ON \`cv_skills_items\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_skills_items_parent_id_idx\` ON \`cv_skills_items\` (\`_parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`cv_skills\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`slug\` text NOT NULL,
  	\`label\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`cv_skills__order_idx\` ON \`cv_skills\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`cv_skills_slug_idx\` ON \`cv_skills\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_skills_updated_at_idx\` ON \`cv_skills\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`cv_skills_created_at_idx\` ON \`cv_skills\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`uses\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`parent_id\` integer,
  	\`logo_id\` integer,
  	\`section\` text,
  	\`subsection\` text,
  	\`url\` text,
  	\`description\` text,
  	\`referral\` integer DEFAULT false,
  	\`hidden\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`uses\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(sql`CREATE INDEX \`uses__order_idx\` ON \`uses\` (\`_order\`);`);
  await db.run(
    sql`CREATE UNIQUE INDEX \`uses_slug_idx\` ON \`uses\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`uses_parent_idx\` ON \`uses\` (\`parent_id\`);`,
  );
  await db.run(sql`CREATE INDEX \`uses_logo_idx\` ON \`uses\` (\`logo_id\`);`);
  await db.run(
    sql`CREATE INDEX \`uses_section_idx\` ON \`uses\` (\`section\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`uses_updated_at_idx\` ON \`uses\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`uses_created_at_idx\` ON \`uses\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`faves_favorite_episodes\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`number\` text,
  	\`title\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`faves\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`faves_favorite_episodes_order_idx\` ON \`faves_favorite_episodes\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`faves_favorite_episodes_parent_id_idx\` ON \`faves_favorite_episodes\` (\`_parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`faves\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`kind\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`title\` text NOT NULL,
  	\`creator\` text,
  	\`year\` text,
  	\`rating\` numeric DEFAULT 5 NOT NULL,
  	\`url\` text,
  	\`icon\` text,
  	\`image_id\` integer,
  	\`tmdb_id\` numeric,
  	\`comment\` text,
  	\`hidden\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`faves__order_idx\` ON \`faves\` (\`_order\`);`,
  );
  await db.run(sql`CREATE INDEX \`faves_kind_idx\` ON \`faves\` (\`kind\`);`);
  await db.run(
    sql`CREATE UNIQUE INDEX \`faves_slug_idx\` ON \`faves\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`faves_image_idx\` ON \`faves\` (\`image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`faves_updated_at_idx\` ON \`faves\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`faves_created_at_idx\` ON \`faves\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`faves_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`faves\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`faves_texts_order_parent\` ON \`faves_texts\` (\`order\`,\`parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`socials\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_order\` text,
  	\`label\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`handle\` text NOT NULL,
  	\`url\` text NOT NULL,
  	\`logo_id\` integer,
  	\`primary\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`socials__order_idx\` ON \`socials\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`socials_slug_idx\` ON \`socials\` (\`slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`socials_logo_idx\` ON \`socials\` (\`logo_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`socials_updated_at_idx\` ON \`socials\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`socials_created_at_idx\` ON \`socials\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`media\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`alt\` text,
  	\`directus_id\` text,
  	\`contrast\` text,
  	\`dark_variant_id\` integer,
  	\`folder_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric,
  	\`sizes_thumbnail_url\` text,
  	\`sizes_thumbnail_width\` numeric,
  	\`sizes_thumbnail_height\` numeric,
  	\`sizes_thumbnail_mime_type\` text,
  	\`sizes_thumbnail_filesize\` numeric,
  	\`sizes_thumbnail_filename\` text,
  	\`sizes_wide_url\` text,
  	\`sizes_wide_width\` numeric,
  	\`sizes_wide_height\` numeric,
  	\`sizes_wide_mime_type\` text,
  	\`sizes_wide_filesize\` numeric,
  	\`sizes_wide_filename\` text,
  	FOREIGN KEY (\`dark_variant_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`folder_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`media_directus_id_idx\` ON \`media\` (\`directus_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_dark_variant_idx\` ON \`media\` (\`dark_variant_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_folder_idx\` ON \`media\` (\`folder_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_updated_at_idx\` ON \`media\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_created_at_idx\` ON \`media\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`media_filename_idx\` ON \`media\` (\`filename\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_sizes_thumbnail_sizes_thumbnail_filename_idx\` ON \`media\` (\`sizes_thumbnail_filename\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`media_sizes_wide_sizes_wide_filename_idx\` ON \`media\` (\`sizes_wide_filename\`);`,
  );
  await db.run(sql`CREATE TABLE \`users_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`users_sessions_order_idx\` ON \`users_sessions\` (\`_order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`users_sessions_parent_id_idx\` ON \`users_sessions\` (\`_parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`users\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`enable_a_p_i_key\` integer,
  	\`api_key\` text,
  	\`api_key_index\` text,
  	\`email\` text NOT NULL,
  	\`reset_password_token\` text,
  	\`reset_password_expiration\` text,
  	\`salt\` text,
  	\`hash\` text,
  	\`reset_password_requested_at\` text,
  	\`login_attempts\` numeric DEFAULT 0,
  	\`lock_until\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`users_updated_at_idx\` ON \`users\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`users_created_at_idx\` ON \`users\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`users_email_idx\` ON \`users\` (\`email\`);`,
  );
  await db.run(sql`CREATE TABLE \`data_sources\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`cursor\` text,
  	\`state\` text,
  	\`status\` text DEFAULT 'pending',
  	\`last_synced_at\` text,
  	\`last_success_at\` text,
  	\`last_error\` text,
  	\`records_synced\` numeric DEFAULT 0
  );
  `);
  await db.run(sql`CREATE TABLE \`sync_runs\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source\` text,
  	\`mode\` text,
  	\`status\` text,
  	\`started_at\` text,
  	\`finished_at\` text,
  	\`records_seen\` numeric DEFAULT 0,
  	\`records_written\` numeric DEFAULT 0,
  	\`cursor_before\` text,
  	\`cursor_after\` text,
  	\`error\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`sync_runs_source_idx\` ON \`sync_runs\` (\`source\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`sync_runs_status_idx\` ON \`sync_runs\` (\`status\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`sync_runs_started_at_idx\` ON \`sync_runs\` (\`started_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`music_scrobbles\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source_id\` text,
  	\`played_at\` text,
  	\`uts\` numeric,
  	\`artist\` text,
  	\`artist_mbid\` text,
  	\`track\` text,
  	\`track_mbid\` text,
  	\`album\` text,
  	\`album_mbid\` text,
  	\`url\` text,
  	\`image_url\` text,
  	\`recording_mbid\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`music_scrobbles_source_id_idx\` ON \`music_scrobbles\` (\`source_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`music_scrobbles_played_at_idx\` ON \`music_scrobbles\` (\`played_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`music_scrobbles_uts_idx\` ON \`music_scrobbles\` (\`uts\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`music_scrobbles_recording_mbid_idx\` ON \`music_scrobbles\` (\`recording_mbid\`);`,
  );
  await db.run(sql`CREATE TABLE \`music_recordings\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`artist\` text,
  	\`length_seconds\` numeric,
  	\`release_date\` text,
  	\`genres\` text,
  	\`genre\` text,
  	\`genre_family\` text,
  	\`artist_area\` text,
  	\`artist_type\` text,
  	\`global_listeners\` numeric,
  	\`global_listens\` numeric,
  	\`fetched_at\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`music_recordings_genre_idx\` ON \`music_recordings\` (\`genre\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`music_recordings_genre_family_idx\` ON \`music_recordings\` (\`genre_family\`);`,
  );
  await db.run(sql`CREATE TABLE \`workouts\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`routine_id\` text,
  	\`description\` text,
  	\`start_time\` text,
  	\`end_time\` text,
  	\`created_at\` text,
  	\`updated_at\` text,
  	\`deleted_at\` text,
  	\`duration_minutes\` numeric,
  	\`payload\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`workouts_routine_id_idx\` ON \`workouts\` (\`routine_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`workouts_start_time_idx\` ON \`workouts\` (\`start_time\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`workouts_deleted_at_idx\` ON \`workouts\` (\`deleted_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`routines\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`folder_id\` numeric,
  	\`folder_title\` text,
  	\`updated_at\` text,
  	\`payload\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`routines_folder_id_idx\` ON \`routines\` (\`folder_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`routines_folder_title_idx\` ON \`routines\` (\`folder_title\`);`,
  );
  await db.run(sql`CREATE TABLE \`exercise_templates\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`primary_muscle_group\` text,
  	\`secondary_muscle_groups\` text,
  	\`is_custom\` integer DEFAULT false
  );
  `);
  await db.run(
    sql`CREATE INDEX \`exercise_templates_primary_muscle_group_idx\` ON \`exercise_templates\` (\`primary_muscle_group\`);`,
  );
  await db.run(sql`CREATE TABLE \`health_days\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`date\` text,
  	\`timezone\` text,
  	\`observed_at\` text,
  	\`steps\` numeric,
  	\`sleep_minutes\` numeric,
  	\`active_minutes\` numeric,
  	\`resting_hr\` numeric,
  	\`avg_hr\` numeric,
  	\`min_hr\` numeric,
  	\`max_hr\` numeric,
  	\`hrv_ms\` numeric,
  	\`spo2_pct\` numeric,
  	\`respiratory_rate\` numeric,
  	\`distance_m\` numeric,
  	\`active_calories\` numeric,
  	\`total_calories\` numeric,
  	\`weight_kg\` numeric,
  	\`body_fat_pct\` numeric,
  	\`vo2_max\` numeric,
  	\`source\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`health_days_date_idx\` ON \`health_days\` (\`date\`);`,
  );
  await db.run(sql`CREATE TABLE \`sleep_sessions\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`date\` text,
  	\`session_start_time\` text,
  	\`session_end_time\` text,
  	\`duration_seconds\` numeric,
  	\`deep_seconds\` numeric,
  	\`rem_seconds\` numeric,
  	\`light_seconds\` numeric,
  	\`awake_seconds\` numeric,
  	\`data_origin\` text,
  	\`observed_at\` text,
  	\`source\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`sleep_sessions_date_idx\` ON \`sleep_sessions\` (\`date\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`sleep_sessions_session_end_time_idx\` ON \`sleep_sessions\` (\`session_end_time\`);`,
  );
  await db.run(sql`CREATE TABLE \`contributions\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source\` text,
  	\`date\` text,
  	\`count\` numeric
  );
  `);
  await db.run(
    sql`CREATE INDEX \`contributions_source_idx\` ON \`contributions\` (\`source\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`contributions_date_idx\` ON \`contributions\` (\`date\`);`,
  );
  await db.run(sql`CREATE TABLE \`github_repos\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`description\` text,
  	\`primary_language\` text,
  	\`languages\` text,
  	\`stars\` numeric DEFAULT 0,
  	\`forks\` numeric DEFAULT 0,
  	\`is_fork\` integer DEFAULT false,
  	\`is_archived\` integer DEFAULT false,
  	\`created_at\` text,
  	\`pushed_at\` text,
  	\`url\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`github_repos_name_idx\` ON \`github_repos\` (\`name\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`github_repos_primary_language_idx\` ON \`github_repos\` (\`primary_language\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`github_repos_pushed_at_idx\` ON \`github_repos\` (\`pushed_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`github_commits\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`repo\` text,
  	\`sha\` text,
  	\`committed_at\` text,
  	\`message\` text,
  	\`additions\` numeric DEFAULT 0,
  	\`deletions\` numeric DEFAULT 0,
  	\`changed_files\` numeric DEFAULT 0,
  	\`language\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`github_commits_repo_idx\` ON \`github_commits\` (\`repo\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`github_commits_committed_at_idx\` ON \`github_commits\` (\`committed_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`watch_history\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`kind\` text,
  	\`title\` text,
  	\`show_title\` text,
  	\`season\` numeric,
  	\`episode\` numeric,
  	\`year\` numeric,
  	\`watched_at\` text,
  	\`watched_at_unknown\` integer DEFAULT false,
  	\`is_backfill\` integer DEFAULT false,
  	\`plays\` numeric DEFAULT 1,
  	\`tmdb_id\` numeric,
  	\`title_id\` text,
  	\`runtime_minutes\` numeric,
  	\`poster_url\` text,
  	\`rating\` numeric
  );
  `);
  await db.run(
    sql`CREATE INDEX \`watch_history_kind_idx\` ON \`watch_history\` (\`kind\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`watch_history_show_title_idx\` ON \`watch_history\` (\`show_title\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`watch_history_watched_at_idx\` ON \`watch_history\` (\`watched_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`watch_history_title_id_idx\` ON \`watch_history\` (\`title_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`tmdb_titles\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`kind\` text,
  	\`title\` text,
  	\`release_year\` numeric,
  	\`genres\` text,
  	\`genre\` text,
  	\`countries\` text,
  	\`language\` text,
  	\`runtime_minutes\` numeric,
  	\`fetched_at\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`tmdb_titles_genre_idx\` ON \`tmdb_titles\` (\`genre\`);`,
  );
  await db.run(sql`CREATE TABLE \`weather_days\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`date\` text,
  	\`temp_max_c\` numeric,
  	\`temp_min_c\` numeric,
  	\`temp_mean_c\` numeric,
  	\`rain_mm\` numeric,
  	\`rain_hours\` numeric,
  	\`sunshine_hours\` numeric,
  	\`daylight_hours\` numeric,
  	\`wind_max_kmh\` numeric,
  	\`weather_code\` numeric,
  	\`sunrise\` text,
  	\`sunset\` text
  );
  `);
  await db.run(
    sql`CREATE INDEX \`weather_days_date_idx\` ON \`weather_days\` (\`date\`);`,
  );
  await db.run(sql`CREATE TABLE \`heart_rate\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`time\` text,
  	\`bpm\` numeric,
  	\`min_bpm\` numeric,
  	\`max_bpm\` numeric,
  	\`samples\` numeric
  );
  `);
  await db.run(
    sql`CREATE INDEX \`heart_rate_time_idx\` ON \`heart_rate\` (\`time\`);`,
  );
  await db.run(sql`CREATE TABLE \`thoughts\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`platform\` text,
  	\`text\` text,
  	\`published_at\` text,
  	\`url\` text,
  	\`reply_to\` text,
  	\`images\` text,
  	\`likes\` numeric,
  	\`reposts\` numeric,
  	\`replies\` numeric
  );
  `);
  await db.run(
    sql`CREATE INDEX \`thoughts_platform_idx\` ON \`thoughts\` (\`platform\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`thoughts_published_at_idx\` ON \`thoughts\` (\`published_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_kv\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	\`data\` text NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`payload_kv_key_idx\` ON \`payload_kv\` (\`key\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_folders_folder_type\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_type_order_idx\` ON \`payload_folders_folder_type\` (\`order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_type_parent_idx\` ON \`payload_folders_folder_type\` (\`parent_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_folders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`folder_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`folder_id\`) REFERENCES \`payload_folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_folders_name_idx\` ON \`payload_folders\` (\`name\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_folders_folder_idx\` ON \`payload_folders\` (\`folder_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_folders_updated_at_idx\` ON \`payload_folders\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_folders_created_at_idx\` ON \`payload_folders\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_locked_documents\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`global_slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_global_slug_idx\` ON \`payload_locked_documents\` (\`global_slug\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_updated_at_idx\` ON \`payload_locked_documents\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_created_at_idx\` ON \`payload_locked_documents\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`posts_id\` integer,
  	\`pages_id\` integer,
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
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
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
  `);
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_cv_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`cv_entries_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_cv_skills_id_idx\` ON \`payload_locked_documents_rels\` (\`cv_skills_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_uses_id_idx\` ON \`payload_locked_documents_rels\` (\`uses_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_faves_id_idx\` ON \`payload_locked_documents_rels\` (\`faves_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_socials_id_idx\` ON \`payload_locked_documents_rels\` (\`socials_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_data_sources_id_idx\` ON \`payload_locked_documents_rels\` (\`data_sources_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_sync_runs_id_idx\` ON \`payload_locked_documents_rels\` (\`sync_runs_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_music_scrobbles_id_idx\` ON \`payload_locked_documents_rels\` (\`music_scrobbles_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_music_recordings_id_idx\` ON \`payload_locked_documents_rels\` (\`music_recordings_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_workouts_id_idx\` ON \`payload_locked_documents_rels\` (\`workouts_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_routines_id_idx\` ON \`payload_locked_documents_rels\` (\`routines_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_exercise_templates_id_idx\` ON \`payload_locked_documents_rels\` (\`exercise_templates_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_health_days_id_idx\` ON \`payload_locked_documents_rels\` (\`health_days_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_sleep_sessions_id_idx\` ON \`payload_locked_documents_rels\` (\`sleep_sessions_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_contributions_id_idx\` ON \`payload_locked_documents_rels\` (\`contributions_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_github_repos_id_idx\` ON \`payload_locked_documents_rels\` (\`github_repos_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_github_commits_id_idx\` ON \`payload_locked_documents_rels\` (\`github_commits_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_watch_history_id_idx\` ON \`payload_locked_documents_rels\` (\`watch_history_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_tmdb_titles_id_idx\` ON \`payload_locked_documents_rels\` (\`tmdb_titles_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_weather_days_id_idx\` ON \`payload_locked_documents_rels\` (\`weather_days_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_heart_rate_id_idx\` ON \`payload_locked_documents_rels\` (\`heart_rate_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_thoughts_id_idx\` ON \`payload_locked_documents_rels\` (\`thoughts_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_payload_folders_id_idx\` ON \`payload_locked_documents_rels\` (\`payload_folders_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_preferences\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`key\` text,
  	\`value\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_preferences_key_idx\` ON \`payload_preferences\` (\`key\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_updated_at_idx\` ON \`payload_preferences\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_created_at_idx\` ON \`payload_preferences\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_preferences_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_preferences\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_order_idx\` ON \`payload_preferences_rels\` (\`order\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_parent_idx\` ON \`payload_preferences_rels\` (\`parent_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_path_idx\` ON \`payload_preferences_rels\` (\`path\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_users_id_idx\` ON \`payload_preferences_rels\` (\`users_id\`);`,
  );
  await db.run(sql`CREATE TABLE \`payload_migrations\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`batch\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_migrations_updated_at_idx\` ON \`payload_migrations\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`payload_migrations_created_at_idx\` ON \`payload_migrations\` (\`created_at\`);`,
  );
  await db.run(sql`CREATE TABLE \`homepage\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`image_id\` integer,
  	\`image_alt\` text,
  	\`bio\` text,
  	\`writings_heading\` text DEFAULT 'Writings',
  	\`_status\` text DEFAULT 'draft',
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`homepage_image_idx\` ON \`homepage\` (\`image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`homepage__status_idx\` ON \`homepage\` (\`_status\`);`,
  );
  await db.run(sql`CREATE TABLE \`_homepage_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`version_title\` text,
  	\`version_image_id\` integer,
  	\`version_image_alt\` text,
  	\`version_bio\` text,
  	\`version_writings_heading\` text DEFAULT 'Writings',
  	\`version__status\` text DEFAULT 'draft',
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`latest\` integer,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_homepage_v_version_version_image_idx\` ON \`_homepage_v\` (\`version_image_id\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_homepage_v_version_version__status_idx\` ON \`_homepage_v\` (\`version__status\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_homepage_v_created_at_idx\` ON \`_homepage_v\` (\`created_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_homepage_v_updated_at_idx\` ON \`_homepage_v\` (\`updated_at\`);`,
  );
  await db.run(
    sql`CREATE INDEX \`_homepage_v_latest_idx\` ON \`_homepage_v\` (\`latest\`);`,
  );
}

export async function down({
  db,
  payload,
  req,
}: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`posts\`;`);
  await db.run(sql`DROP TABLE \`posts_texts\`;`);
  await db.run(sql`DROP TABLE \`_posts_v\`;`);
  await db.run(sql`DROP TABLE \`_posts_v_texts\`;`);
  await db.run(sql`DROP TABLE \`pages\`;`);
  await db.run(sql`DROP TABLE \`_pages_v\`;`);
  await db.run(sql`DROP TABLE \`cv_entries_bullets\`;`);
  await db.run(sql`DROP TABLE \`cv_entries_activities\`;`);
  await db.run(sql`DROP TABLE \`cv_entries\`;`);
  await db.run(sql`DROP TABLE \`cv_entries_texts\`;`);
  await db.run(sql`DROP TABLE \`cv_entries_rels\`;`);
  await db.run(sql`DROP TABLE \`cv_skills_items\`;`);
  await db.run(sql`DROP TABLE \`cv_skills\`;`);
  await db.run(sql`DROP TABLE \`uses\`;`);
  await db.run(sql`DROP TABLE \`faves_favorite_episodes\`;`);
  await db.run(sql`DROP TABLE \`faves\`;`);
  await db.run(sql`DROP TABLE \`faves_texts\`;`);
  await db.run(sql`DROP TABLE \`socials\`;`);
  await db.run(sql`DROP TABLE \`media\`;`);
  await db.run(sql`DROP TABLE \`users_sessions\`;`);
  await db.run(sql`DROP TABLE \`users\`;`);
  await db.run(sql`DROP TABLE \`data_sources\`;`);
  await db.run(sql`DROP TABLE \`sync_runs\`;`);
  await db.run(sql`DROP TABLE \`music_scrobbles\`;`);
  await db.run(sql`DROP TABLE \`music_recordings\`;`);
  await db.run(sql`DROP TABLE \`workouts\`;`);
  await db.run(sql`DROP TABLE \`routines\`;`);
  await db.run(sql`DROP TABLE \`exercise_templates\`;`);
  await db.run(sql`DROP TABLE \`health_days\`;`);
  await db.run(sql`DROP TABLE \`sleep_sessions\`;`);
  await db.run(sql`DROP TABLE \`contributions\`;`);
  await db.run(sql`DROP TABLE \`github_repos\`;`);
  await db.run(sql`DROP TABLE \`github_commits\`;`);
  await db.run(sql`DROP TABLE \`watch_history\`;`);
  await db.run(sql`DROP TABLE \`tmdb_titles\`;`);
  await db.run(sql`DROP TABLE \`weather_days\`;`);
  await db.run(sql`DROP TABLE \`heart_rate\`;`);
  await db.run(sql`DROP TABLE \`thoughts\`;`);
  await db.run(sql`DROP TABLE \`payload_kv\`;`);
  await db.run(sql`DROP TABLE \`payload_folders_folder_type\`;`);
  await db.run(sql`DROP TABLE \`payload_folders\`;`);
  await db.run(sql`DROP TABLE \`payload_locked_documents\`;`);
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`);
  await db.run(sql`DROP TABLE \`payload_preferences\`;`);
  await db.run(sql`DROP TABLE \`payload_preferences_rels\`;`);
  await db.run(sql`DROP TABLE \`payload_migrations\`;`);
  await db.run(sql`DROP TABLE \`homepage\`;`);
  await db.run(sql`DROP TABLE \`_homepage_v\`;`);
}
