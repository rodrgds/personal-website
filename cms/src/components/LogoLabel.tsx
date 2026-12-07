"use client";

import { useField } from "@payloadcms/ui";
import { useEffect, useState } from "react";

interface MediaDoc {
  url?: string;
  filename?: string;
  contrast?: "white" | "black" | "monochrome" | null;
  sizes?: { thumbnail?: { url?: string | null } };
}

/** An inline Logo block shows the logo itself, at the text's height. */
export default function LogoLabel() {
  // The block's upload field holds the media id (numeric on SQLite).
  const { value: file } = useField<number | null>({ path: "file" });
  const [media, setMedia] = useState<MediaDoc>();

  useEffect(() => {
    if (file == null) return;
    const controller = new AbortController();
    fetch(`/api/media/${file}?depth=0`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : undefined))
      .then(setMedia)
      .catch(() => undefined);
    return () => controller.abort();
  }, [file]);

  const src = media?.sizes?.thumbnail?.url ?? media?.url;
  if (!src) return <span>Logo</span>;
  return (
    <img
      src={src}
      alt={media?.filename ?? "Logo"}
      className={media?.contrast ? `logo-${media.contrast}` : undefined}
      style={{ height: "1.1em", width: "auto", verticalAlign: "-0.15em" }}
    />
  );
}
