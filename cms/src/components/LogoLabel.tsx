"use client";

import { useField } from "@payloadcms/ui";

import { useMedia } from "./useMedia";

/** An inline Logo block shows the logo itself, at the text's height. */
export default function LogoLabel() {
  // The block's upload field holds the media id (numeric on SQLite).
  const { value: file } = useField<number | null>({ path: "file" });
  const media = useMedia(file);
  if (!media?.src) return <span>Logo</span>;
  return (
    <img
      src={media.src}
      alt={media.alt ?? media.filename ?? "Logo"}
      className={media.contrast ? `logo-${media.contrast}` : undefined}
      style={{ height: "1.1em", width: "auto", verticalAlign: "-0.15em" }}
    />
  );
}
