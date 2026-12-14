import { describe, expect, test } from "bun:test";

import type { NoteCheck } from "../src/check";
import { parseDeepLink } from "../src/links";
import {
  LiveSyncSchema,
  snapshotOf,
  SyncWatch,
  syncState,
  type SyncState,
} from "../src/livesync";
import { openTooltip, sitePageUrl } from "../src/site";
import { indicator } from "../src/status";

const published: NoteCheck = {
  state: "published",
  folder: "posts",
  issues: [],
};
const draft: NoteCheck = { state: "draft", folder: "posts", issues: [] };
const changed: NoteCheck = { state: "changed", folder: "posts", issues: [] };
const invalid: NoteCheck = {
  state: "changed",
  folder: "posts",
  issues: ["title: Required", "slug: Required"],
};
const synced: SyncState = { kind: "synced", pending: 0 };

describe("status indicator", () => {
  test("a published, synced note is green and says Published", () => {
    expect(indicator(published, synced)).toMatchObject({
      tone: "ok",
      label: "Published",
    });
  });

  test("unpublished changes are yellow, and a draft is not an error", () => {
    expect(indicator(changed, synced)).toMatchObject({
      tone: "pending",
      label: "Changes not published",
    });
    expect(
      indicator({ ...draft, issues: ["slug: Required"] }, synced),
    ).toMatchObject({ tone: "pending", label: "Draft" });
  });

  test("a non-site note shows only the sync state", () => {
    const shown = indicator(undefined, synced);
    expect(shown).toMatchObject({ tone: "ok", label: "Synced" });
    expect(shown?.details).toHaveLength(1);
  });

  test("nothing to show without LiveSync outside site/", () => {
    expect(indicator(undefined, undefined)).toBeUndefined();
    expect(indicator({ state: "outside", issues: [] }, undefined)).toBe(
      undefined,
    );
  });

  test("without LiveSync the site state alone decides", () => {
    expect(indicator(published, undefined)).toMatchObject({ tone: "ok" });
    expect(indicator(draft, undefined)).toMatchObject({
      tone: "pending",
      label: "Draft",
    });
  });

  test("drafts and changes waiting to upload are yellow", () => {
    expect(indicator(draft, synced)?.tone).toBe("pending");
    expect(indicator(published, { kind: "pending", pending: 2 })).toMatchObject(
      { tone: "pending", label: "2 to upload" },
    );
    expect(indicator(published, { kind: "syncing", pending: 0 })?.tone).toBe(
      "pending",
    );
  });

  test("a sync error or an invalid note is red, and the worst part leads", () => {
    expect(indicator(published, { kind: "error", pending: 0 })).toMatchObject({
      tone: "problem",
      label: "Sync error",
    });
    expect(indicator(invalid, synced)).toMatchObject({
      tone: "problem",
      label: "Changes not published, 2 problems",
    });
    const both = indicator(draft, { kind: "offline", pending: 1 });
    expect(both).toMatchObject({ tone: "problem", label: "Offline" });
    expect(both?.details).toHaveLength(2);
  });
});

describe("LiveSync state", () => {
  const snapshot = (
    status: string | undefined,
    queued = 0,
    problems: string[] = [],
  ) => ({
    status,
    queued,
    applying: false,
    live: false,
    problems,
  });

  test("an unreachable server is an error even before a sync starts", () => {
    // LiveSync stops before replicating, so its status stays NOT_CONNECTED;
    // only its unresolved errors say the NAS cannot be reached.
    const state = syncState(
      snapshot("NOT_CONNECTED", 0, [
        "Network Error: Failed to fetch: RemoteRequestError",
      ]),
      5,
      true,
    );
    expect(state).toEqual({
      kind: "error",
      pending: 5,
      reason: "Network Error: Failed to fetch: RemoteRequestError",
    });
    expect(indicator(undefined, state)).toMatchObject({
      tone: "problem",
      label: "Can't reach sync",
    });
  });

  test("from its replication status", () => {
    expect(syncState(snapshot("COMPLETED"), 0, true).kind).toBe("synced");
    expect(syncState(snapshot("PAUSED"), 0, true).kind).toBe("synced");
    expect(syncState(snapshot("STARTED"), 0, true).kind).toBe("syncing");
    expect(syncState(snapshot("ERRORED"), 0, true).kind).toBe("error");
    expect(syncState(snapshot("NOT_CONNECTED"), 0, true).kind).toBe("waiting");
  });

  test("local changes and queues keep it from reading synced", () => {
    expect(syncState(snapshot("COMPLETED"), 3, true)).toEqual({
      kind: "pending",
      pending: 3,
    });
    expect(syncState(snapshot("COMPLETED", 4), 0, true).kind).toBe("syncing");
  });

  test("offline wins over everything", () => {
    expect(syncState(snapshot("COMPLETED"), 0, false).kind).toBe("offline");
  });

  test("a missing or reshaped plugin does not parse", () => {
    expect(LiveSyncSchema.safeParse(undefined).success).toBe(false);
    expect(LiveSyncSchema.safeParse({}).success).toBe(false);
    expect(LiveSyncSchema.safeParse({ core: { _services: 3 } }).success).toBe(
      false,
    );
  });

  test("reading LiveSync 1.0.54's shape", () => {
    const onChanged = (): void => {};
    const parsed = LiveSyncSchema.safeParse({
      core: {
        settings: { liveSync: false },
        _services: {
          replicator: {
            replicationStatics: {
              value: { syncStatus: "COMPLETED", sent: 3 },
              onChanged,
            },
          },
          replication: {
            replicationResultCount: { value: 0 },
            storageApplyingCount: { value: 1 },
            databaseQueueCount: { value: 2 },
            _unresolvedErrorManager: { _occurredErrors: new Set() },
          },
          remote: {
            _unresolvedErrors: {
              _occurredErrors: new Set(["\u200bNetwork Error: x"]),
            },
          },
          fileProcessing: {
            totalQueued: { value: -1 },
            batched: { value: "x" },
          },
        },
      },
    });
    expect(parsed.success && snapshotOf(parsed.data)).toEqual({
      status: "COMPLETED",
      queued: 3,
      applying: true,
      live: false,
      problems: ["Network Error: x"],
      onChanged,
      offChanged: undefined,
    });
  });
});

describe("sync watcher", () => {
  test("redraws when the server becomes unreachable between runs", () => {
    // LiveSync keeps syncStatus at COMPLETED when a later periodic run
    // fails to connect; only its unresolved errors change.
    const remoteErrors = new Set<string>();
    const app = {
      plugins: {
        plugins: {
          "obsidian-livesync": {
            core: {
              settings: { liveSync: false },
              _services: {
                replicator: {
                  replicationStatics: { value: { syncStatus: "COMPLETED" } },
                },
                remote: {
                  _unresolvedErrors: { _occurredErrors: remoteErrors },
                },
              },
            },
          },
        },
      },
    };
    let draws = 0;
    // SAFETY: SyncWatch reads only app.plugins.plugins, which the fake has.
    const watch = new SyncWatch(app as never, () => draws++);
    watch.poll();
    const before = draws;
    watch.poll();
    expect(draws).toBe(before);

    remoteErrors.add("Network Error: Failed to fetch");
    watch.poll();
    expect(draws).toBe(before + 1);
    expect(watch.state(true)?.kind).toBe("error");

    remoteErrors.clear();
    watch.poll();
    expect(draws).toBe(before + 2);
    expect(watch.state(true)?.kind).toBe("synced");
  });
});

describe("open on rgo.pt", () => {
  test("only notes with a page on rgo.pt get one", () => {
    expect(sitePageUrl("posts", "x", { slug: "fonts-i-use" })).toBe(
      "https://rgo.pt/posts/fonts-i-use",
    );
    expect(sitePageUrl("posts", "x", {})).toBeUndefined();
    expect(sitePageUrl("cv", "ark", {})).toBeUndefined();
    expect(sitePageUrl("socials", "gh", { url: "https://github.com/x" })).toBe(
      undefined,
    );
    expect(sitePageUrl("uses", "x", { name: "Ghostty" })).toBe(
      "https://rgo.pt/uses#:~:text=Ghostty",
    );
  });

  test("drafts say the page is not there yet", () => {
    expect(openTooltip("posts", true)).toBe("Open on rgo.pt");
    expect(openTooltip("posts", false)).toContain("404");
    expect(openTooltip("faves", false)).toContain("not published yet");
  });
});

describe("deep links", () => {
  // Obsidian replaces the link's `action` with the handler's name.
  const params = (query: string) => ({
    ...Object.fromEntries(new URLSearchParams(query)),
    action: "rgo-site",
  });

  test("open a note by path", () => {
    expect(
      parseDeepLink(
        params("vault=2ndbrain&action=open&file=site%2Fposts%2Ffonts-i-use.md"),
      ),
    ).toEqual({ kind: "open", path: "site/posts/fonts-i-use.md" });
    expect(parseDeepLink({ action: "open", file: "/site/cv/ark" })).toEqual({
      kind: "open",
      path: "site/cv/ark.md",
    });
  });

  test("open a Bases dashboard as it is", () => {
    expect(parseDeepLink(params("file=site%2Fbases%2FFaves.base"))).toEqual({
      kind: "open",
      path: "site/bases/Faves.base",
    });
  });

  test("new note in a collection", () => {
    expect(parseDeepLink(params("action=new&collection=posts"))).toEqual({
      kind: "new",
      note: "post",
    });
    expect(parseDeepLink(params("collection=cv"))).toEqual({
      kind: "new",
      note: "cv",
    });
    expect(parseDeepLink(params("collection=faves"))).toMatchObject({
      note: "fave",
    });
  });

  test("bad links are errors, not exceptions", () => {
    expect(parseDeepLink(params("file=..%2Fsecrets.md")).kind).toBe("error");
    expect(parseDeepLink(params("file=")).kind).toBe("error");
    expect(parseDeepLink(params("collection=socials")).kind).toBe("error");
    expect(parseDeepLink(params("vault=2ndbrain")).kind).toBe("error");
  });
});
