"use client";

import type { DefaultCellComponentProps, UploadFieldClient } from "payload";

import { type MediaDoc, useMedia } from "./useMedia";

/** A list column for an upload field: the picture, not its filename. */
export default function ThumbCell({
  cellData,
}: DefaultCellComponentProps<UploadFieldClient, number | MediaDoc | null>) {
  const media = useMedia(cellData);
  if (!media?.src) return null;
  return (
    <img
      src={media.src}
      alt={media.alt ?? media.filename ?? ""}
      title={media.filename ?? undefined}
      className={[
        "cms-thumb",
        media.contrast ? `logo-${media.contrast}` : "",
      ].join(" ")}
    />
  );
}
