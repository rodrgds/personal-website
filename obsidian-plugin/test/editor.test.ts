import { expect, mock, test } from "bun:test";

import { MediaIndex } from "../src/media";
import type { Vault } from "../src/render";

mock.module("obsidian", () => ({
  editorInfoField: {},
  editorLivePreviewField: {},
  setIcon: () => {},
}));

const { LogoWidget } = await import("../src/editor");

// media.json is read on first use, so an open note first draws its logos
// with no media ("?"). CodeMirror keeps a widget's old DOM whenever the new
// widget is `eq` to it, so a logo must compare unequal once media has loaded.
test("a logo drawn before media.json loaded is redrawn once it has", () => {
  const loaded = MediaIndex.parse(
    JSON.stringify({
      version: 1,
      files: [{ id: 1, file: "a.png", mimeType: "image/png", alt: "a" }],
    }),
  );
  expect(loaded.get("a.png")).toBeDefined();
  let media = new MediaIndex();
  const vault: Vault = { media: () => media, resource: () => undefined };

  const before = new LogoWidget("a.png", vault);
  media = loaded;
  const after = new LogoWidget("a.png", vault);

  expect(after.eq(before)).toBe(false);
  expect(new LogoWidget("a.png", vault).eq(after)).toBe(true);
});
