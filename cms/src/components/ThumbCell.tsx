"use client";

import type { DefaultCellComponentProps, UploadFieldClient } from "payload";

import { Link, useConfig } from "@payloadcms/ui";
import { formatAdminURL } from "payload/shared";

import { type MediaDoc, useMedia } from "./useMedia";

/** A list column for an upload field: the picture, not its filename. As
 * the first column it links to the document, like Payload's own cells. */
export default function ThumbCell({
  cellData,
  collectionSlug,
  link,
  onClick,
  rowData,
}: DefaultCellComponentProps<UploadFieldClient, number | MediaDoc | null>) {
  const media = useMedia(cellData);
  const {
    config: {
      routes: { admin: adminRoute },
    },
  } = useConfig();

  const picture = media?.src ? (
    <img
      src={media.src}
      alt={media.alt ?? media.filename ?? ""}
      title={media.filename ?? undefined}
      className={[
        "cms-thumb",
        media.contrast ? `logo-${media.contrast}` : "",
      ].join(" ")}
    />
  ) : null;

  if (onClick) {
    return (
      <button
        type="button"
        className="cms-thumb-link"
        onClick={() => onClick({ cellData, collectionSlug, rowData })}
      >
        {picture ?? "Open"}
      </button>
    );
  }
  if (link && rowData?.id !== undefined) {
    const path: `/${string}` = `/collections/${collectionSlug}/${encodeURIComponent(String(rowData.id))}`;
    return (
      <Link
        href={formatAdminURL({ adminRoute, path })}
        prefetch={false}
        className="cms-thumb-link"
      >
        {picture ?? "Open"}
      </Link>
    );
  }
  return picture;
}
