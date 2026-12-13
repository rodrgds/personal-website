// Gallery edits checked against the site's own renderer: what the toolbar
// writes is what rgo.pt draws.
import { expect, test } from "bun:test";

import type { VaultContext } from "../../src/lib/vault/conventions";
import { renderVaultHtml } from "../../src/lib/vault/markdown";
import { stripComments } from "../../src/lib/vault/conventions";
import {
  findGalleries,
  parseGallery,
  printGallery,
  setCaption,
  setRow,
  setSize,
} from "../src/gallery";

const ids = new Map([
  ["one.png", "1"],
  ["two.png", "2"],
]);
const context: VaultContext = {
  media: (target) => {
    const id = ids.get(target);
    return id ? { id, alt: "" } : undefined;
  },
  note: () => undefined,
  isScene: () => false,
};

test("edited galleries render as the site expects", () => {
  const lines = ["> [!gallery] Shots", "> ![[one.png]]", "> ![[two.png]] old"];
  const [block] = findGalleries(lines);
  expect(block).toBeDefined();
  let gallery = parseGallery(lines, true);
  gallery = setRow(gallery, true);
  gallery = setSize(gallery, 0, "large");
  gallery = setCaption(gallery, 1, "a <b> & *c*");
  const { html } = renderVaultHtml(printGallery(gallery).join("\n"), context);
  expect(html).toBe(
    '<div class="gallery gallery--row"><p class="gallery-label">Shots</p><div class="gallery-strip"><div class="gallery-track">' +
      '<figure class="large"><img src="/media/1?width=960" alt="" loading="lazy"></figure>' +
      '<figure><img src="/media/2?width=480" alt="" loading="lazy"><figcaption>a &lt;b&gt; &amp; *c*</figcaption></figure>' +
      "</div></div></div>",
  );
});

test("hidden comments never reach the page, except inside code", () => {
  expect(stripComments("a %%secret%% b <!-- note --> c")).toBe("a  b  c");
  expect(stripComments("x\n%%\nprivate\n%%\ny")).toBe("x\n\ny");
  expect(stripComments("top\n%% never closed\nprivate")).toBe("top\n");
  expect(stripComments("keep `%%code%%` %%gone%%")).toBe("keep `%%code%%` ");
  const fenced = "```\n%%in fence%%\n<!-- too -->\n```";
  expect(stripComments(fenced)).toBe(fenced);
  const html = renderVaultHtml(
    "Public %%private%%\n\n<!-- private -->",
    context,
  ).html;
  expect(html).not.toContain("private");
});
