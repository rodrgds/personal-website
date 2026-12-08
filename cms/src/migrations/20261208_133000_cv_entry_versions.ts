import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-sqlite";
import { saveVersion } from "payload";

// The CV entries came over without version rows. With drafts on, the admin
// list reads the latest version of each entry, so it showed none of them.
// Each entry without a version gets its current, published state saved as
// one, the way an edit would. The entries themselves are left as they are.

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const collection = payload.collections["cv-entries"].config;
  const { docs } = await payload.find({
    collection: "cv-entries",
    depth: 0,
    pagination: false,
    trash: true,
    req,
  });
  for (const doc of docs) {
    const { totalDocs } = await payload.countVersions({
      collection: "cv-entries",
      where: { parent: { equals: doc.id } },
      req,
    });
    if (totalDocs > 0) continue;
    await saveVersion({
      id: doc.id,
      collection,
      docWithLocales: doc,
      operation: "update",
      payload,
      req,
    });
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // The versions are history; nothing to undo.
}
