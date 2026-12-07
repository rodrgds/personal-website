"use client";

import { useRowLabel } from "@payloadcms/ui";

import { useMedia } from "./useMedia";

interface GalleryItem {
  kind?: "picture" | "video" | null;
  image?: number | null;
  caption?: string | null;
  youtube?: string | null;
}

const YOUTUBE_ID = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/;

/** A gallery item's tile: its picture (a video's poster or YouTube
 * thumbnail) and caption. Clicking the tile opens its fields. */
export default function GalleryItemLabel() {
  const { data, rowNumber = 0 } = useRowLabel<GalleryItem>();
  const media = useMedia(data?.image ?? null);
  const youtube = data?.youtube ? YOUTUBE_ID.exec(data.youtube)?.[1] : null;
  const src =
    media?.src ??
    (youtube ? `https://i.ytimg.com/vi/${youtube}/mqdefault.jpg` : null);
  const video = data?.kind === "video";
  const caption =
    data?.caption || (video ? "Video" : `Picture ${rowNumber + 1}`);

  return (
    <span className="cms-tile">
      {src ? (
        <img src={src} alt="" className="cms-tile__image" />
      ) : (
        <span className="cms-tile__image cms-tile__image--empty">
          {video ? "No poster" : "No picture"}
        </span>
      )}
      <span className="cms-tile__caption">
        {video ? "▶ " : ""}
        {caption}
      </span>
    </span>
  );
}
