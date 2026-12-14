// What Self-hosted LiveSync is doing, read from its runtime. LiveSync has
// no public API, so everything here reads its internals defensively: a
// missing plugin or a changed shape gives `undefined`, never an error.
//
// Signals (LiveSync 1.0.54):
// - `core.services.replicator.replicationStatics`: a reactive value whose
//   `syncStatus` is NOT_CONNECTED, STARTED, CONNECTED, JOURNAL_SEND,
//   JOURNAL_RECEIVE, PAUSED, COMPLETED, CLOSED or ERRORED. A failed
//   replication, network failures included, ends in ERRORED until the next
//   one starts.
// - the queue counters its own status bar sums (`fileProcessing.*`,
//   `replication.*`): local changes waiting to reach its database, and
//   remote changes being written to the vault.
// - the unresolved errors of its remote and replication services
//   (`remote._unresolvedErrors`, `replication._unresolvedErrorManager`,
//   each an `_occurredErrors` set of messages): a server it cannot reach
//   stops replication before it starts, so `syncStatus` stays
//   NOT_CONNECTED and only these say why. They clear once it connects.
// - `core.settings.liveSync`: continuous sync; otherwise it syncs on start,
//   on a timer, on save or on file open, and is idle between runs.
//
// The database does not expose what is still to upload, so the watcher
// counts vault changes made since the last replication started and clears
// them when a replication completes.

import type { App } from "obsidian";
import { z } from "zod";

type Listen = (listener: () => void) => void;

const listen = z
  .custom<Listen>((value) => value instanceof Function)
  .optional()
  .catch(undefined);

/** An unresolved-error manager: its messages, none when unreadable. */
const errors = z
  .object({
    _occurredErrors: z
      .custom<Set<unknown>>((value) => value instanceof Set)
      .transform((set) => [...set].map(String)),
  })
  .transform(({ _occurredErrors }) => _occurredErrors)
  .catch([]);

/** A reactive counter: its `value`, 0 when missing or not a count. */
const counter = z
  .object({ value: z.number() })
  .transform(({ value }) => (Number.isFinite(value) ? Math.max(0, value) : 0))
  .catch(0);

export const LiveSyncSchema = z.object({
  core: z.object({
    settings: z
      .object({ liveSync: z.boolean().catch(false) })
      .catch({ liveSync: false }),
    _services: z.object({
      replicator: z.object({
        replicationStatics: z.object({
          value: z
            .object({ syncStatus: z.string().optional().catch(undefined) })
            .catch({ syncStatus: undefined }),
          onChanged: listen,
          offChanged: listen,
        }),
      }),
      replication: z
        .object({
          replicationResultCount: counter,
          storageApplyingCount: counter,
          databaseQueueCount: counter,
          _unresolvedErrorManager: errors,
        })
        .catch({
          replicationResultCount: 0,
          storageApplyingCount: 0,
          databaseQueueCount: 0,
          _unresolvedErrorManager: [],
        }),
      remote: z
        .object({ _unresolvedErrors: errors })
        .catch({ _unresolvedErrors: [] }),
      fileProcessing: z
        .object({ processing: counter, totalQueued: counter, batched: counter })
        .catch({ processing: 0, totalQueued: 0, batched: 0 }),
    }),
  }),
});

const AppSchema = z.object({
  plugins: z.object({
    plugins: z.object({ "obsidian-livesync": LiveSyncSchema }),
  }),
});

/** LiveSync's state at one moment, as plain values. */
export interface LiveSyncSnapshot {
  /** `syncStatus`, e.g. "COMPLETED"; undefined when unreadable. */
  status: string | undefined;
  /** Items in its local queues (to store, to apply, being processed). */
  queued: number;
  /** Whether remote changes are being written to the vault right now. */
  applying: boolean;
  /** Continuous sync is on. */
  live: boolean;
  /** Why it cannot sync (unreachable server...), until it connects. */
  problems: string[];
  /** Subscribe to and unsubscribe from changes of `status`. */
  onChanged?: Listen;
  offChanged?: Listen;
}

export type SyncKind =
  /** Every change made here has been uploaded. */
  | "synced"
  /** A replication is running or changes are being applied. */
  | "syncing"
  /** Changes made here are waiting for the next replication. */
  | "pending"
  /** No replication has run yet in this session. */
  | "waiting"
  /** The last replication failed (server unreachable, rejected...). */
  | "error"
  /** The device is offline. */
  | "offline";

export interface SyncState {
  kind: SyncKind;
  /** Notes changed here and not yet uploaded. */
  pending: number;
  /** For "error": what LiveSync reported, when it said. */
  reason?: string;
}

export type LiveSync = z.infer<typeof LiveSyncSchema>;

/** The state of a parsed LiveSync plugin instance. */
export function snapshotOf(livesync: LiveSync): LiveSyncSnapshot {
  const { settings, _services: services } = livesync.core;
  const statics = services.replicator.replicationStatics;
  const { replication, remote, fileProcessing: files } = services;
  const incoming =
    replication.replicationResultCount + replication.storageApplyingCount;
  return {
    status: statics.value.syncStatus,
    queued:
      incoming +
      replication.databaseQueueCount +
      files.processing +
      files.totalQueued +
      files.batched,
    applying: incoming > 0,
    live: settings.liveSync,
    problems: [
      ...remote._unresolvedErrors,
      ...replication._unresolvedErrorManager,
    ].map((message) => message.replace(/\u200b/g, "").trim()),
    onChanged: statics.onChanged,
    offChanged: statics.offChanged,
  };
}

/** Read LiveSync's state from Obsidian's `app`; undefined when LiveSync
 * is not loaded or no longer looks as expected. */
export function readLiveSync(app: App): LiveSyncSnapshot | undefined {
  try {
    const parsed = AppSchema.safeParse(app);
    return parsed.success
      ? snapshotOf(parsed.data.plugins.plugins["obsidian-livesync"])
      : undefined;
  } catch {
    // A getter in LiveSync threw while being read.
    return undefined;
  }
}

/** The sync state shown to the user. `pending` counts vault changes since
 * the last replication started. */
export function syncState(
  snapshot: LiveSyncSnapshot,
  pending: number,
  online: boolean,
): SyncState {
  const of = (kind: SyncKind): SyncState => ({ kind, pending });
  if (!online) return of("offline");
  const [reason] = snapshot.problems;
  if (reason !== undefined) return { kind: "error", pending, reason };
  switch (snapshot.status) {
    case "ERRORED":
      return of("error");
    case "STARTED":
    case "JOURNAL_SEND":
    case "JOURNAL_RECEIVE":
      return of("syncing");
    // Continuous sync is CONNECTED while it transfers and PAUSED once
    // caught up; a single run is CONNECTED until it completes.
    case "CONNECTED":
      return of("syncing");
    case "NOT_CONNECTED":
    case undefined:
      return of(pending ? "pending" : "waiting");
  }
  if (snapshot.queued) return of("syncing");
  // CLOSED with continuous sync on: it stopped, so changes wait.
  if (snapshot.status === "CLOSED" && snapshot.live && pending)
    return of("pending");
  return of(pending ? "pending" : "synced");
}

/** Statuses after which everything made before the run began is uploaded. */
const DONE = new Set(["COMPLETED", "PAUSED"]);
const RUNNING = new Set(["STARTED", "CONNECTED"]);

export const SYNC_RETRY_MS = 2000;
export const SYNC_STARTUP_MS = 30_000;
export const SYNC_POLL_MS = 15_000;

/** How long to wait before polling LiveSync again: every 2 seconds while
 * it may still be loading, then every 15. Status changes arrive by the
 * subscription; the poll resubscribes after LiveSync reloads and notices
 * unresolved errors, which LiveSync records without a status change. */
export function syncPollDelay(
  subscribed: boolean,
  sinceStartMs: number,
): number {
  return !subscribed && sinceStartMs < SYNC_STARTUP_MS
    ? SYNC_RETRY_MS
    : SYNC_POLL_MS;
}

/**
 * Follows LiveSync: subscribes to its replication statistics (and polls,
 * to pick LiveSync up after it loads or reloads), and counts the vault
 * changes made since the last replication started.
 */
export class SyncWatch {
  /** The subscription to LiveSync's statistics, while there is one. */
  private subscribed: { on: Listen; off: Listen | undefined } | undefined;
  private status: string | undefined;
  /** LiveSync's unresolved errors when last observed. */
  private problems = "";
  /** When the replication now running (or last run) started. */
  private startedAt = 0;
  /** Vault changes not yet covered by a completed replication. */
  private readonly changes = new Map<string, number>();
  private readonly listener = (): void => this.observe();

  constructor(
    /** Obsidian's `app`, where LiveSync's plugin instance is found. */
    private readonly app: App,
    private readonly changed: () => void,
  ) {}

  /** Whether LiveSync's status changes reach this watcher. */
  get subscribedNow(): boolean {
    return this.subscribed !== undefined;
  }

  /** A note was changed in the vault (not by LiveSync applying remote
   * changes). */
  touch(path: string): void {
    const snapshot = readLiveSync(this.app);
    if (!snapshot || snapshot.applying) return;
    this.changes.set(path, Date.now());
    this.changed();
  }

  /** Resubscribe if LiveSync was (re)loaded, then read its state. */
  poll(): void {
    const snapshot = readLiveSync(this.app);
    if (snapshot?.onChanged !== this.subscribed?.on) {
      this.unsubscribe();
      const on = snapshot?.onChanged;
      try {
        on?.(this.listener);
        if (on) this.subscribed = { on, off: snapshot?.offChanged };
      } catch {
        // Polling still follows it.
      }
    }
    this.observe();
  }

  private observe(): void {
    const snapshot = readLiveSync(this.app);
    const status = snapshot?.status;
    // A failed periodic run can leave syncStatus as it was (COMPLETED) and
    // only add an unresolved error, so a change of problems redraws too.
    const problems = snapshot?.problems.join("\n") ?? "";
    if (status === this.status && problems === this.problems) return;
    this.problems = problems;
    if (status === this.status) {
      this.changed();
      return;
    }
    const before = this.status;
    this.status = status;
    if (status && RUNNING.has(status) && !(before && RUNNING.has(before)))
      this.startedAt = Date.now();
    if (status && DONE.has(status)) {
      for (const [path, at] of this.changes)
        if (at < this.startedAt) this.changes.delete(path);
    }
    this.changed();
  }

  /** The state to show; undefined without LiveSync. */
  state(online = navigator.onLine): SyncState | undefined {
    const snapshot = readLiveSync(this.app);
    return snapshot
      ? syncState(snapshot, this.changes.size, online)
      : undefined;
  }

  private unsubscribe(): void {
    try {
      this.subscribed?.off?.(this.listener);
    } catch {
      // Nothing to undo.
    }
    this.subscribed = undefined;
  }

  dispose(): void {
    this.unsubscribe();
  }
}
