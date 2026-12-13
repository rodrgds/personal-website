// The gallery as it looks on rgo.pt, with a small toolbar to edit its
// Markdown: wrap or row, label, captions, sizes, order, removing tiles and
// adding pictures (drop, paste or pick files).

import { setIcon } from "obsidian";

import {
  appendItems,
  itemsOf,
  moveItem,
  nextSize,
  removeItem,
  setCaption,
  setLabel,
  setRow,
  setSize,
  type Gallery,
} from "./gallery";
import { galleryElement, type Vault } from "./render";

export interface GalleryHost {
  vault: Vault;
  /** Rewrite the gallery's Markdown in the note. */
  edit(change: (gallery: Gallery) => Gallery): void;
  /** Save picked or dropped files to site/assets; their file names. */
  save(files: File[]): Promise<string[]>;
  /** Put the cursor in the Markdown. */
  showSource(): void;
  ask(title: string, value: string): Promise<string | undefined>;
  /** One of `choices`, picked from a list; undefined when cancelled. */
  choose(
    placeholder: string,
    choices: readonly string[],
  ): Promise<string | undefined>;
  /** A picture already in site/assets, by name; undefined when cancelled. */
  pickImage(): Promise<string | undefined>;
}

function button(
  parent: HTMLElement,
  icon: string,
  label: string,
  run: () => void,
): HTMLButtonElement {
  const el = parent.createEl("button", {
    cls: "rgo-gallery-button clickable-icon",
    attr: { "aria-label": label, type: "button" },
  });
  setIcon(el, icon);
  el.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    run();
  });
  return el;
}

const EXISTING = "Choose an existing image";
const NEW = "Add new image";

/** The add button: a picture already in site/assets, or new files. */
async function addPictures(
  host: GalleryHost,
  add: (names: string[]) => void,
): Promise<void> {
  const choice = await host.choose("Add to the gallery", [EXISTING, NEW]);
  if (choice === EXISTING) {
    const file = await host.pickImage();
    if (file) add([file]);
  } else if (choice === NEW) {
    pickFiles(host, add);
  }
}

function pickFiles(host: GalleryHost, add: (names: string[]) => void): void {
  const input = createEl("input", {
    attr: { type: "file", accept: "image/*", multiple: "true" },
  });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    if (files.length) void host.save(files).then(add);
  });
  input.click();
}

/** The gallery with its toolbar; without a host it is only drawn. */
export function galleryWidget(
  gallery: Gallery,
  vault: Vault,
  host: GalleryHost | undefined,
): HTMLElement {
  const root = createDiv({ cls: "rgo-site rgo-gallery-widget" });
  const drawn = galleryElement(gallery, vault);
  if (!host) {
    root.append(drawn);
    return root;
  }
  const add = (names: string[]): void => {
    if (names.length)
      host.edit((g) =>
        appendItems(
          g,
          names.map((name) => `![[${name}]]`),
        ),
      );
  };

  const bar = root.createDiv({ cls: "rgo-gallery-toolbar" });
  const layout = bar.createDiv({
    cls: "rgo-segmented",
    attr: { role: "group", "aria-label": "Layout" },
  });
  for (const [row, text, hint] of [
    [false, "Wrap", "Thumbnails that wrap onto more lines"],
    [true, "Row", "One row that scrolls sideways"],
  ] as const) {
    const el = layout.createEl("button", {
      text,
      cls: gallery.row === row ? "is-active" : "",
      attr: {
        type: "button",
        "aria-pressed": String(gallery.row === row),
        "aria-label": hint,
      },
    });
    el.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (gallery.row !== row) host.edit((g) => setRow(g, row));
    });
  }
  button(
    bar,
    "tag",
    gallery.label ? `Label: ${gallery.label}` : "Add a label",
    () => {
      void host.ask("Gallery label", gallery.label).then((label) => {
        if (label !== undefined) host.edit((g) => setLabel(g, label));
      });
    },
  );
  button(bar, "image-plus", "Add pictures (or drop them here)", () => {
    void addPictures(host, add);
  });
  bar.createDiv({ cls: "rgo-gallery-spacer" });
  button(bar, "code-2", "Edit Markdown", () => host.showSource());

  root.append(drawn);
  const items = itemsOf(gallery);
  drawn.querySelectorAll("figure").forEach((figure, index) => {
    const item = items[index];
    if (!item) return;
    figure.addClass("rgo-tile");
    const tools = figure.createDiv({ cls: "rgo-tile-tools" });
    if (item.kind !== "other") {
      button(
        tools,
        "pencil",
        item.caption ? `Caption: ${item.caption}` : "Add a caption",
        () => {
          void host.ask("Caption", item.caption).then((caption) => {
            if (caption !== undefined)
              host.edit((g) => setCaption(g, index, caption));
          });
        },
      );
    }
    if (item.kind === "picture") {
      const size = button(
        tools,
        "maximize-2",
        `Size: ${item.size} (click for ${nextSize(item.size)})`,
        () => host.edit((g) => setSize(g, index, nextSize(item.size))),
      );
      size.createSpan({
        cls: "rgo-size-badge",
        text: item.size[0]?.toUpperCase() ?? "N",
      });
    }
    if (index > 0)
      button(tools, "arrow-left", "Move earlier", () =>
        host.edit((g) => moveItem(g, index, -1)),
      );
    if (index < items.length - 1) {
      button(tools, "arrow-right", "Move later", () =>
        host.edit((g) => moveItem(g, index, 1)),
      );
    }
    button(tools, "x", "Remove from the gallery (the file stays)", () =>
      host.edit((g) => removeItem(g, index)),
    );
  });

  // Drop pictures from the desktop or another app onto the gallery.
  root.addEventListener("dragover", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.stopPropagation();
    root.addClass("is-dropping");
  });
  root.addEventListener("dragleave", () => root.removeClass("is-dropping"));
  root.addEventListener("drop", (event) => {
    root.removeClass("is-dropping");
    const files = [...(event.dataTransfer?.files ?? [])].filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!files.length) return;
    event.preventDefault();
    event.stopPropagation();
    void host.save(files).then(add);
  });
  return root;
}
