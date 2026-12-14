// The one status item at the bottom right: the open note's state on the
// site and LiveSync's state, as a coloured dot, a short label and a
// tooltip in plain words.

import { explain, type NoteCheck } from "./check";
import type { SyncState } from "./livesync";

/** Green, yellow, red. */
export type Tone = "ok" | "pending" | "problem";

export interface Indicator {
  tone: Tone;
  label: string;
  /** One sentence per part (site, sync), for the tooltip. */
  details: string[];
}

interface Part {
  tone: Tone;
  label: string;
  detail: string;
}

const RANK = { ok: 0, pending: 1, problem: 2 } satisfies Record<Tone, number>;

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

function sitePart(check: NoteCheck): Part | undefined {
  const problems = check.issues.length;
  const detail = `Note: ${explain(check)}${problems ? " Click to see the problems." : ""}`;
  switch (check.state) {
    case "outside":
      return undefined;
    case "published":
      return { tone: "ok", label: "Published", detail };
    case "draft":
      return { tone: "pending", label: "Draft", detail };
    case "changed":
      return problems
        ? {
            tone: "problem",
            label: `Changes not published, ${plural(problems, "problem")}`,
            detail,
          }
        : { tone: "pending", label: "Changes not published", detail };
  }
}

function syncPart(sync: SyncState): Part {
  const waiting = sync.pending
    ? ` ${plural(sync.pending, "note")} changed here ${sync.pending === 1 ? "is" : "are"} not uploaded yet.`
    : "";
  switch (sync.kind) {
    case "synced":
      return {
        tone: "ok",
        label: "Synced",
        detail: "Sync: every change made here is uploaded.",
      };
    case "syncing":
      return {
        tone: "pending",
        label: "Syncing",
        detail: `Sync: a sync with the server is running.${waiting}`,
      };
    case "pending":
      return {
        tone: "pending",
        label: `${sync.pending} to upload`,
        detail: `Sync: waiting for the next sync.${waiting}`,
      };
    case "waiting":
      return {
        tone: "pending",
        label: "Not synced yet",
        detail: "Sync: LiveSync has not synced since Obsidian started.",
      };
    case "error":
      return sync.reason && /network|fetch|connect|timeout/i.test(sync.reason)
        ? {
            tone: "problem",
            label: "Can't reach sync",
            detail: `Sync: the sync server (the NAS) is not reachable: ${sync.reason}. Edits are kept on this device and upload once it is reachable again; check Tailscale.`,
          }
        : {
            tone: "problem",
            label: "Sync error",
            detail: `Sync: ${sync.reason ?? "the last sync failed"}. LiveSync retries on its next run; its log has the details.${waiting}`,
          };
    case "offline":
      return {
        tone: "problem",
        label: "Offline",
        detail: `Sync: this device is offline, so it cannot reach the sync server.${waiting}`,
      };
  }
}

/**
 * The indicator for the open note's check (undefined with no note open)
 * and LiveSync's state (undefined without LiveSync). Undefined when there
 * is nothing to show: no LiveSync and not a site note.
 *
 * The worst part sets the colour and the label; the tooltip names every
 * part. A site note that is fine and synced reads "Published".
 */
export function indicator(
  check: NoteCheck | undefined,
  sync: SyncState | undefined,
): Indicator | undefined {
  const site = check ? sitePart(check) : undefined;
  const parts = [site, sync ? syncPart(sync) : undefined].filter(
    (part): part is Part => part !== undefined,
  );
  const worst = parts.reduce<Part | undefined>(
    (at, part) => (!at || RANK[part.tone] > RANK[at.tone] ? part : at),
    undefined,
  );
  if (!worst) return undefined;
  // All fine: say what the note is rather than "Synced".
  const lead = worst.tone === "ok" && site ? site : worst;
  return {
    tone: worst.tone,
    label: lead.label,
    details: parts.map((part) => part.detail),
  };
}
