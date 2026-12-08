import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`homepage\` DROP COLUMN \`writings_heading\`;`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` DROP COLUMN \`version_writings_heading\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`homepage\` ADD \`writings_heading\` text DEFAULT 'Writings';`)
  await db.run(sql`ALTER TABLE \`_homepage_v\` ADD \`version_writings_heading\` text DEFAULT 'Writings';`)
}
