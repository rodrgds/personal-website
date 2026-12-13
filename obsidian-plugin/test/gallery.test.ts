import { describe, expect, test } from "bun:test";

import {
  appendItems,
  findGalleries,
  itemsOf,
  moveItem,
  parseGallery,
  printGallery,
  removeItem,
  setCaption,
  setLabel,
  setRow,
  setSize,
  type Gallery,
} from "../src/gallery";

function edit(source: string, change: (g: Gallery) => Gallery): string {
  const lines = source.split("\n");
  const [block] = findGalleries(lines);
  if (!block) throw new Error("no gallery");
  const gallery = parseGallery(
    lines.slice(block.from, block.to + 1),
    block.callout,
  );
  return printGallery(change(gallery)).join("\n");
}

const GALLERY = [
  "> [!gallery] Screenshots",
  "> ![[one.png]] caption one",
  "> ![[two.png|large]]",
  "> [Demo walkthrough](https://www.youtube.com/watch?v=abcdefghijk)",
].join("\n");

describe("findGalleries", () => {
  test("finds callouts and lone pictures, not logos or code", () => {
    const lines = [
      "Intro with ![[a.png|logo]] inline.",
      "",
      "![[diagram.png|large]] The pipeline",
      "",
      "```md",
      "> [!gallery]",
      "> ![[nope.png]]",
      "```",
      "",
      "> [!gallery|row]",
      "> ![[x.png]]",
      "> ![[y.png]]",
      "after",
      "",
      "![[logo.png|logo]]",
      "",
      "![[two-lines.png]]",
      "second line of the same paragraph",
    ];
    expect(findGalleries(lines)).toEqual([
      { from: 2, to: 2, callout: false },
      { from: 9, to: 11, callout: true },
    ]);
  });
});

describe("gallery edits", () => {
  test("reads items, label and layout", () => {
    const gallery = parseGallery(GALLERY.split("\n"), true);
    expect(gallery.label).toBe("Screenshots");
    expect(gallery.row).toBe(false);
    expect(itemsOf(gallery)).toEqual([
      {
        kind: "picture",
        file: "one.png",
        size: "normal",
        caption: "caption one",
      },
      { kind: "picture", file: "two.png", size: "large", caption: "" },
      {
        kind: "video",
        url: "https://www.youtube.com/watch?v=abcdefghijk",
        caption: "Demo walkthrough",
      },
    ]);
  });

  test("an unchanged gallery prints as written", () => {
    expect(edit(GALLERY, (g) => g)).toBe(GALLERY);
  });

  test("switches between wrap and row", () => {
    const row = edit(GALLERY, (g) => setRow(g, true));
    expect(row.split("\n")[0]).toBe("> [!gallery|row] Screenshots");
    expect(edit(row, (g) => setRow(g, false))).toBe(GALLERY);
  });

  test("sets a caption, escaping Markdown", () => {
    const out = edit(GALLERY, (g) => setCaption(g, 1, "a *big* one [v2]"));
    expect(out.split("\n")[2]).toBe(
      "> ![[two.png|large]] a \\*big\\* one \\[v2\\]",
    );
    expect(itemsOf(parseGallery(out.split("\n"), true))[1]).toMatchObject({
      caption: "a *big* one [v2]",
    });
  });

  test("captions a bare video link as a Markdown link", () => {
    const out = edit("> [!gallery]\n> <https://youtu.be/abcdefghijk>", (g) =>
      setCaption(g, 0, "Talk"),
    );
    expect(out).toBe("> [!gallery]\n> [Talk](https://youtu.be/abcdefghijk)");
  });

  test("cycles a size and keeps other embed options", () => {
    const out = edit("> [!gallery]\n> ![[a.png|alt text]] cap", (g) =>
      setSize(g, 0, "full"),
    );
    expect(out).toBe("> [!gallery]\n> ![[a.png|full|alt text]] cap");
    expect(edit(out, (g) => setSize(g, 0, "normal"))).toBe(
      "> [!gallery]\n> ![[a.png|alt text]] cap",
    );
  });

  test("moves an item, keeping blank lines where they were", () => {
    const source = "> [!gallery]\n> ![[a.png]]\n>\n> ![[b.png]]";
    expect(edit(source, (g) => moveItem(g, 0, 1))).toBe(
      "> [!gallery]\n> ![[b.png]]\n>\n> ![[a.png]]",
    );
    expect(edit(source, (g) => moveItem(g, 0, -1))).toBe(source);
  });

  test("removes and appends items", () => {
    const removed = edit(GALLERY, (g) => removeItem(g, 0));
    expect(removed.split("\n")).toEqual([
      "> [!gallery] Screenshots",
      "> ![[two.png|large]]",
      "> [Demo walkthrough](https://www.youtube.com/watch?v=abcdefghijk)",
    ]);
    const added = edit(removed, (g) =>
      appendItems(removeItem(g, 0), ["![[new.png]]"]),
    );
    expect(added.split("\n").slice(1)).toEqual([
      "> [Demo walkthrough](https://www.youtube.com/watch?v=abcdefghijk)",
      "> ![[new.png]]",
    ]);
  });

  test("a lone picture becomes a gallery when it grows", () => {
    const lone = "![[a.png|large]] The pipeline";
    expect(edit(lone, (g) => setCaption(g, 0, "New"))).toBe(
      "![[a.png|large]] New",
    );
    expect(edit(lone, (g) => appendItems(g, ["![[b.png]]"]))).toBe(
      "> [!gallery]\n> ![[a.png|large]] The pipeline\n> ![[b.png]]",
    );
    expect(edit(lone, (g) => setRow(g, true))).toBe(
      "> [!gallery|row]\n> ![[a.png|large]] The pipeline",
    );
  });

  test("sets the label, escaped", () => {
    expect(edit(GALLERY, (g) => setLabel(g, "")).split("\n")[0]).toBe(
      "> [!gallery]",
    );
    expect(edit(GALLERY, (g) => setLabel(g, "Team_2")).split("\n")[0]).toBe(
      "> [!gallery] Team\\_2",
    );
  });
});
