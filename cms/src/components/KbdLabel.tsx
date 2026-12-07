"use client";

import { useField } from "@payloadcms/ui";

/** An inline Key block shows the key itself, as the site draws <kbd>. */
export default function KbdLabel() {
  const { value } = useField<string | null>({ path: "keys" });
  return <kbd className="cms-kbd">{value || "Key"}</kbd>;
}
