// The content loaders' cache. Its own module, so loaders anywhere in
// src/lib/cms can be built at import time without an import cycle.

const TTL_MS = 60_000;

const expirers = new Set<() => void>();

/** After an edit in Payload (src/pages/api/refresh.ts): the next read of
 * each loader waits for Payload, its last copy still the fallback. */
export function expireContent(): void {
  for (const expire of expirers) expire();
}

/**
 * A cached loader. A copy over a minute old is served while a new one loads
 * behind it, so visits never wait for Payload once it has a copy. After an
 * edit the next read waits for a copy read after the edit, so a reload after
 * saving shows the change. A failed read keeps serving the last good copy.
 */
export function cachedLoader<T>(
  name: string,
  load: () => Promise<T>,
): () => Promise<T> {
  // Bumped by each edit; a copy read before the latest edit is not served.
  let edits = 0;
  let value: { data: T; at: number; edits: number } | undefined;
  let running: { edits: number; data: Promise<T> } | undefined;
  expirers.add(() => {
    edits += 1;
  });
  const refresh = (): Promise<T> => {
    if (running?.edits === edits) return running.data;
    const after = edits;
    // A read already under way may predate the edit: read again after it.
    const previous = running?.data.catch(() => undefined);
    const data = (previous ?? Promise.resolve())
      .then(load)
      .then((loaded) => {
        value = { data: loaded, at: Date.now(), edits: after };
        return loaded;
      })
      .catch((error: Error) => {
        if (!value) throw error;
        console.warn(`[cms] ${name}: serving the last copy`, error);
        return value.data;
      })
      .finally(() => {
        if (running?.data === data) running = undefined;
      });
    running = { edits: after, data };
    return data;
  };
  return () => {
    if (!value || value.edits !== edits) return refresh();
    if (Date.now() - value.at >= TTL_MS) {
      refresh().catch(() => undefined);
    }
    return Promise.resolve(value.data);
  };
}
