import {
  ACTIVITY_SOURCES,
  SOURCE_LABELS,
  SYNC_SOURCES,
  type SyncMode,
  type SyncSource,
} from "../src/lib/personal-data/model";
import { getStore } from "../src/lib/personal-data/store";
import {
  formatSyncResult,
  syncAllPersonalData,
  syncPersonalDataSource,
} from "../src/lib/personal-data/sync";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function isSyncSource(value: string): value is SyncSource {
  return SYNC_SOURCES.some((source) => source === value);
}

/** Each source's row in `data_sources` (its cursor and health), added the
 * first time; existing rows are left as they are. The tables themselves are
 * Payload collections (cms/src/collections/synced.ts). */
async function ensureSources(): Promise<void> {
  await getStore().upsertMany(
    "data_sources",
    SYNC_SOURCES.map((source) => ({
      id: source,
      label: SOURCE_LABELS[source],
      cursor: null,
      state: null,
      status: "pending",
      last_synced_at: null,
      last_success_at: null,
      last_error: null,
      records_synced: 0,
    })),
    true,
  );
}

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === "sync") {
    await ensureSources();
    const requestedSource = option("--source") ?? "all";
    const mode: SyncMode = process.argv.includes("--full")
      ? "full"
      : "incremental";
    const results =
      requestedSource === "all"
        ? await syncAllPersonalData(mode)
        : isSyncSource(requestedSource)
          ? [await syncPersonalDataSource(requestedSource, mode)]
          : [];

    if (results.length === 0) {
      throw new Error(
        `Unknown source '${requestedSource}'. Expected all or ${SYNC_SOURCES.join(", ")}.`,
      );
    }
    for (const result of results) console.log(formatSyncResult(result));
    return;
  }

  console.error(
    [
      "Usage:",
      `  bun run personal-data sync --source <all|${SYNC_SOURCES.join("|")}> [--full]`,
      `\nPublic activity metrics: ${ACTIVITY_SOURCES.join(", ")}`,
    ].join("\n"),
  );
  process.exitCode = 2;
}

await main();
