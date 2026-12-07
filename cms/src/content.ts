import type { CollectionConfig, LivePreviewConfig } from "payload";

import { CONTENT_ACCESS } from "./access";
import { refreshAfterChange, refreshAfterDelete } from "./refresh";
import { pathOf, previewToken, SITE_URL, type PreviewTarget } from "./site";

/** What a content collection keeps of its past. */
type History =
  /** Drafts with autosave, previewed live beside the form. */
  | { drafts: true; preview: "posts" | "cv-entries" }
  /** Every save kept, to compare or restore. */
  | { drafts: false }
  /** Nothing kept (media: the file is the content). */
  | "none";

/** Autosave interval of drafts; the live preview reloads after each. */
const AUTOSAVE_MS = 2000;
const KEEP_VERSIONS = 50;

/** The link that shows a document's draft on the site, signed so only the
 * CMS can make one. Local runs can point it at a dev site with SITE_URL. */
export function previewUrl(target: PreviewTarget, slug?: string | null) {
  const secret = process.env.SITE_REFRESH_SECRET;
  if (!secret) return null;
  const base = process.env.SITE_URL ?? SITE_URL;
  const token = encodeURIComponent(previewToken(secret, target));
  // The home page opens with the long bio shown, so both bios are in view.
  const hash = target.kind === "homepage" ? "#about" : "";
  return `${base}${pathOf(target, slug)}?preview=${token}${hash}`;
}

/** Phone and desktop frames for the live preview. */
export const BREAKPOINTS: LivePreviewConfig["breakpoints"] = [
  { name: "phone", label: "Phone", width: 390, height: 844 },
  { name: "desktop", label: "Desktop", width: 1280, height: 800 },
];

export const draftVersions = {
  drafts: { autosave: { interval: AUTOSAVE_MS } },
  maxPerDoc: KEEP_VERSIONS,
};

/**
 * A collection of site content, all set up the same way: only the admin
 * writes, deletes go to the trash, saves are kept as versions (drafts with
 * a live preview where a page shows the document), and every change asks
 * the site to read again.
 */
export function contentCollection(
  config: CollectionConfig,
  history: History,
): CollectionConfig {
  const drafts = history !== "none" && history.drafts;
  const preview =
    history !== "none" && history.drafts ? history.preview : undefined;
  const url = preview
    ? ({ data }: { data: { id?: number | string; slug?: string | null } }) =>
        previewUrl({ kind: preview, id: Number(data.id) }, data.slug)
    : undefined;
  return {
    ...config,
    access: { ...CONTENT_ACCESS, ...config.access },
    trash: true,
    versions:
      history === "none"
        ? false
        : drafts
          ? draftVersions
          : { maxPerDoc: KEEP_VERSIONS },
    admin: {
      ...config.admin,
      ...(url && {
        livePreview: { url, breakpoints: BREAKPOINTS },
        preview: (doc) =>
          previewUrl(
            { kind: preview ?? "posts", id: Number(doc.id) },
            doc.slug ? String(doc.slug) : null,
          ),
      }),
    },
    hooks: {
      ...config.hooks,
      afterChange: [...(config.hooks?.afterChange ?? []), refreshAfterChange],
      afterDelete: [...(config.hooks?.afterDelete ?? []), refreshAfterDelete],
    },
  };
}
