"use client";

import { useEffect, useState } from "react";

export interface MediaDoc {
  id: number;
  url?: string | null;
  filename?: string | null;
  alt?: string | null;
  contrast?: "white" | "black" | "monochrome" | null;
  sizes?: { thumbnail?: { url?: string | null } };
}

// One request per file for the whole admin session, however many cells and
// labels show it.
const cache = new Map<number, Promise<MediaDoc | undefined>>();

function load(id: number) {
  let pending = cache.get(id);
  if (!pending) {
    pending = fetch(`/api/media/${id}?depth=0`, { credentials: "include" })
      .then((response) => (response.ok ? response.json() : undefined))
      .catch(() => undefined);
    cache.set(id, pending);
  }
  return pending;
}

function isId(value: number | MediaDoc | null | undefined): value is number {
  return typeof value === "number";
}

/** The media document behind an upload field's value (an id, or the
 * document itself when the list already populated it). */
export function useMedia(value: number | MediaDoc | null | undefined) {
  const id = isId(value) ? value : undefined;
  const populated = value != null && !isId(value) ? value : undefined;
  const [media, setMedia] = useState<MediaDoc>();

  useEffect(() => {
    if (id === undefined) return;
    let live = true;
    void load(id).then((doc) => {
      if (live) setMedia(doc);
    });
    return () => {
      live = false;
    };
  }, [id]);

  const doc = populated ?? media;
  return doc && { ...doc, src: doc.sizes?.thumbnail?.url ?? doc.url };
}
