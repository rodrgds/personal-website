import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
} from "payload";

/**
 * The site caches what it reads from here for a minute; a change asks it to
 * read again (its /api/refresh), so an edit shows on the next page load.
 * Saves in a burst (autosave while typing) send one request after a pause.
 */
const PAUSE_MS = 1500;
let pending: ReturnType<typeof setTimeout> | undefined;

function refreshSite(skip: boolean) {
  const url = process.env.SITE_REFRESH_URL;
  const secret = process.env.SITE_REFRESH_SECRET;
  if (skip || !url || !secret) return;
  clearTimeout(pending);
  pending = setTimeout(() => {
    fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(10_000),
    }).catch((error: Error) => {
      console.error(`Site refresh failed: ${error.message}`);
    });
  }, PAUSE_MS);
}

/** The importer sets `context.skipRefresh` so a full copy sends nothing. */
const skipped = (context: { skipRefresh?: boolean }) =>
  context.skipRefresh === true;

export const refreshAfterChange: CollectionAfterChangeHook = ({ req }) => {
  refreshSite(skipped(req.context));
};

export const refreshAfterDelete: CollectionAfterDeleteHook = ({ req }) => {
  refreshSite(skipped(req.context));
};

export const refreshAfterGlobalChange: GlobalAfterChangeHook = ({ req }) => {
  refreshSite(skipped(req.context));
};

/** Adds the refresh hooks to a content collection. */
export function withRefresh<T extends { hooks?: object }>(config: T): T {
  return {
    ...config,
    hooks: {
      ...config.hooks,
      afterChange: [refreshAfterChange],
      afterDelete: [refreshAfterDelete],
    },
  };
}
