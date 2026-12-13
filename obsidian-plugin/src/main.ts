// rgo.pt site: writing the site's notes in Obsidian as they will look on
// the site (docs/vault-content.md). Everything here applies only to notes
// under site/; the rest of the vault is left alone.

import type { Extension } from "@codemirror/state";
import {
  debounce,
  Editor,
  MarkdownView,
  Notice,
  Plugin,
  TFile,
  type EditorPosition,
} from "obsidian";

import {
  checkNote,
  explain,
  isSitePath,
  sitePath,
  type NoteCheck,
} from "./check";
import { editorExtensions, type EditorHost } from "./editor";
import { isGalleryHeader } from "./gallery";
import {
  addMedia,
  assetName,
  ASSETS,
  MEDIA_JSON,
  MediaIndex,
  type NewMedia,
} from "./media";
import { readingProcessor } from "./reading";
import { embedCard, tickAges, type Vault } from "./render";
import { pageUrl, PageFieldsSchema } from "./site";
import { CV_KINDS, FAVE_KINDS, newNote, type NoteKind } from "./templates";
import { askChoice, askText, CheckModal, LogoModal, LogoSuggest } from "./ui";

async function imageSize(
  file: File,
): Promise<{ width?: number; height?: number }> {
  if (file.type === "image/svg+xml") return {};
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return {};
  }
}

export default class RgoSitePlugin extends Plugin {
  private media = MediaIndex.parse(undefined);
  private readonly extensions: Extension[] = [];
  private status: HTMLElement | undefined;
  /** The issues last told about, per note, so a notice shows once. */
  private readonly told = new Map<string, string>();

  private readonly vaultView: Vault = {
    media: () => this.media,
    resource: (name) => {
      const file = this.app.vault.getFileByPath(`${ASSETS}/${name}`);
      return file ? this.app.vault.getResourcePath(file) : undefined;
    },
  };

  private readonly host: EditorHost = {
    vault: this.vaultView,
    save: (files) => this.saveAssets(files),
    ask: (title, value) => askText(this.app, title, value),
  };

  async onload(): Promise<void> {
    await this.loadMedia();
    this.extensions.push(editorExtensions(this.host));
    this.registerEditorExtension(this.extensions);
    this.registerMarkdownPostProcessor(readingProcessor(this.vaultView));
    this.registerMarkdownCodeBlockProcessor("html-embed", (source, el, ctx) => {
      if (!isSitePath(ctx.sourcePath)) {
        el.createEl("pre").createEl("code", { text: source });
        return;
      }
      el.append(embedCard(source, () => this.openOnSite(ctx.sourcePath)));
    });
    this.registerEditorSuggest(new LogoSuggest(this.app, this.vaultView));
    this.registerInterval(window.setInterval(() => tickAges(document), 80));

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file.path === MEDIA_JSON) void this.loadMedia(true);
        else if (file instanceof TFile && isSitePath(file.path))
          this.checkLater(file);
      }),
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file.path === MEDIA_JSON) void this.loadMedia(true);
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => void this.updateStatus()),
    );
    this.registerEvent(
      this.app.workspace.on("editor-paste", (event, editor, info) =>
        this.onFiles(event, event.clipboardData, editor, info.file),
      ),
    );
    this.registerEvent(
      this.app.workspace.on("editor-drop", (event, editor, info) =>
        this.onFiles(event, event.dataTransfer, editor, info.file),
      ),
    );

    this.status = this.addStatusBarItem();
    this.status.addClass("rgo-status", "mod-clickable");
    this.status.addEventListener("click", () => void this.showCheck());
    this.app.workspace.onLayoutReady(() => void this.updateStatus());

    this.addCommands();
  }

  // ------------------------------------------------------------------------
  // Media

  private async loadMedia(redraw = false): Promise<void> {
    const file = this.app.vault.getFileByPath(MEDIA_JSON);
    const text = file ? await this.app.vault.read(file) : undefined;
    this.media = MediaIndex.parse(text);
    if (redraw) {
      // New editor extensions, so open notes draw with the new media.
      this.extensions.splice(
        0,
        this.extensions.length,
        editorExtensions(this.host),
      );
      this.app.workspace.updateOptions();
      this.app.workspace.getLeavesOfType("markdown").forEach((leaf) => {
        if (
          leaf.view instanceof MarkdownView &&
          leaf.view.getMode() === "preview"
        ) {
          leaf.view.previewMode.rerender(true);
        }
      });
    }
  }

  /** Save pictures into site/assets and list them in media.json; their
   * new file names. */
  async saveAssets(files: File[]): Promise<string[]> {
    const vault = this.app.vault;
    if (!vault.getFolderByPath(ASSETS)) await vault.createFolder(ASSETS);
    const names: string[] = [];
    const added: NewMedia[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const name = assetName(
        file.name,
        (n) =>
          names.includes(n) ||
          vault.getAbstractFileByPath(`${ASSETS}/${n}`) !== null ||
          this.media.byName.has(n),
      );
      await vault.createBinary(`${ASSETS}/${name}`, await file.arrayBuffer());
      names.push(name);
      added.push({
        file: name,
        mimeType: file.type,
        ...(await imageSize(file)),
      });
    }
    if (!added.length) return names;
    const json = vault.getFileByPath(MEDIA_JSON);
    try {
      if (json) await vault.process(json, (text) => addMedia(text, added));
      else await vault.create(MEDIA_JSON, addMedia(undefined, added));
    } catch (error) {
      new Notice(
        `rgo.pt: saved ${names.join(", ")} but could not add it to media.json (${String(error)})`,
      );
    }
    await this.loadMedia(true);
    new Notice(`rgo.pt: added ${names.join(", ")} to site/assets`);
    return names;
  }

  /** Pictures pasted or dropped into a site note go to site/assets. */
  private onFiles(
    event: Event,
    data: DataTransfer | null,
    editor: Editor,
    file: TFile | null,
  ): void {
    if (event.defaultPrevented || !file || !isSitePath(file.path) || !data)
      return;
    const files = [...data.files].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault();
    const cursor = editor.getCursor();
    void this.saveAssets(files).then((names) =>
      this.insertEmbeds(editor, cursor, names),
    );
  }

  private insertEmbeds(
    editor: Editor,
    at: EditorPosition,
    names: string[],
  ): void {
    if (!names.length) return;
    const line = editor.getLine(at.line);
    const embeds = names.map((name) => `![[${name}]]`);
    // Inside a gallery: one more line in it.
    let start = at.line;
    while (start > 0 && editor.getLine(start).startsWith(">")) start -= 1;
    if (
      line.startsWith(">") &&
      (isGalleryHeader(editor.getLine(start)) ||
        isGalleryHeader(editor.getLine(start + 1)))
    ) {
      const end = { line: at.line, ch: line.length };
      editor.replaceRange(embeds.map((e) => `\n> ${e}`).join(""), end);
      return;
    }
    const text =
      names.length === 1
        ? (embeds[0] ?? "")
        : ["> [!gallery]", ...embeds.map((e) => `> ${e}`)].join("\n");
    const blankBefore = line.trim() === "" ? "" : "\n\n";
    editor.replaceRange(
      `${blankBefore}${text}\n`,
      line.trim() === "" ? at : { line: at.line, ch: line.length },
    );
  }

  // ------------------------------------------------------------------------
  // Checks

  private async check(file: TFile): Promise<NoteCheck> {
    const result = checkNote(file.path, await this.app.vault.cachedRead(file));
    // Wikilinks resolve by note name across posts and CV entries.
    if (result.folder === "posts" || result.folder === "cv") {
      const twins = this.app.vault
        .getMarkdownFiles()
        .filter(
          (other) =>
            other !== file &&
            other.basename === file.basename &&
            /^site\/(posts|cv)\//.test(other.path),
        );
      if (twins.length) {
        result.issues.push(
          `(name): ${twins[0]?.path} has the same name; links to ${file.basename} are ambiguous`,
        );
      }
    }
    return result;
  }

  private readonly checkLater = (() => {
    const pending = new Map<string, () => void>();
    return (file: TFile): void => {
      let run = pending.get(file.path);
      if (!run) {
        run = debounce(() => void this.afterSave(file), 1500, true);
        pending.set(file.path, run);
      }
      run();
    };
  })();

  /** After a save: refresh the status and tell once about new problems. */
  private async afterSave(file: TFile): Promise<void> {
    const result = await this.check(file);
    if (this.app.workspace.getActiveFile() === file) this.render(result);
    const key = result.state === "invalid" ? result.issues.join("\n") : "";
    const before = this.told.get(file.path) ?? "";
    if (key === before) return;
    this.told.set(file.path, key);
    if (key) {
      new Notice(
        `rgo.pt will not serve ${file.basename}: ${result.issues.slice(0, 3).join("; ")}${result.issues.length > 3 ? "…" : ""}\nA note with errors is skipped whole.`,
        10000,
      );
    } else if (before) {
      new Notice(`rgo.pt: ${file.basename} is valid again.`);
    }
  }

  private async updateStatus(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file || !isSitePath(file.path)) {
      this.status?.hide();
      return;
    }
    this.render(await this.check(file));
  }

  private render(result: NoteCheck): void {
    const status = this.status;
    if (!status) return;
    if (result.state === "outside") {
      status.hide();
      return;
    }
    status.show();
    status.empty();
    status.removeClass("is-published", "is-draft", "is-invalid");
    status.addClass(`is-${result.state}`);
    const label =
      result.state === "published"
        ? "rgo.pt: published"
        : result.state === "draft"
          ? `rgo.pt: draft${result.issues.length ? ` (${result.issues.length} to fix)` : ""}`
          : `rgo.pt: not served, ${result.issues.length} problem${result.issues.length === 1 ? "" : "s"}`;
    status.createSpan({ cls: "rgo-status-dot" });
    status.createSpan({ text: label });
    status.setAttr("aria-label", explain(result));
  }

  private async showCheck(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file) return;
    const result = await this.check(file);
    this.render(result);
    new CheckModal(
      this.app,
      file.basename,
      explain(result),
      result.issues,
    ).open();
  }

  // ------------------------------------------------------------------------
  // Commands

  private openOnSite(path: string): void {
    const file = this.app.vault.getFileByPath(path);
    const at = sitePath(path);
    if (!file || at === undefined) {
      new Notice("rgo.pt: this note is not under site/");
      return;
    }
    const fields = PageFieldsSchema.safeParse(
      this.app.metadataCache.getFileCache(file)?.frontmatter ?? {},
    );
    void this.check(file).then((result) => {
      if (!result.folder) {
        new Notice("rgo.pt: this note is not in one of the site's folders");
        return;
      }
      if (result.state !== "published")
        new Notice(
          `rgo.pt: ${file.basename} is ${result.state === "draft" ? "a draft" : "not valid"}, so the page may not show it yet.`,
        );
      window.open(
        pageUrl(
          result.folder,
          file.basename,
          fields.success ? fields.data : {},
        ),
      );
    });
  }

  private async createNote(kind: NoteKind): Promise<void> {
    let variant = "";
    if (kind === "cv")
      variant = (await askChoice(this.app, "Kind of CV entry", CV_KINDS)) ?? "";
    if (kind === "fave")
      variant = (await askChoice(this.app, "Kind of fave", FAVE_KINDS)) ?? "";
    if ((kind === "cv" || kind === "fave") && !variant) return;
    const title = await askText(
      this.app,
      kind === "use" || kind === "cv" ? "Name" : "Title",
      "",
    );
    if (!title?.trim()) return;
    const note = newNote(kind, title.trim(), variant);
    let path = note.path;
    for (let n = 2; this.app.vault.getAbstractFileByPath(path); n += 1) {
      path = note.path.replace(/\.md$/, `-${n}.md`);
    }
    const folder = path.slice(0, path.lastIndexOf("/"));
    if (!this.app.vault.getFolderByPath(folder))
      await this.app.vault.createFolder(folder);
    const file = await this.app.vault.create(path, note.content);
    await this.app.workspace.getLeaf(false).openFile(file);
  }

  private addCommands(): void {
    const inSite = (view: MarkdownView | null): boolean =>
      !!view?.file && isSitePath(view.file.path);

    this.addCommand({
      id: "insert-gallery",
      name: "Insert gallery",
      editorCheckCallback: (checking, editor, view) => {
        if (!inSite(view instanceof MarkdownView ? view : null)) return false;
        if (checking) return true;
        const selected = editor.getSelection();
        const embeds = selected.split("\n").filter((line) => line.trim());
        const body = embeds.length
          ? embeds.map((line) => `> ${line.replace(/^>\s?/, "")}`).join("\n")
          : "> ";
        editor.replaceSelection(`> [!gallery]\n${body}`);
        return true;
      },
    });
    this.addCommand({
      id: "wrap-kbd",
      name: "Wrap selection in kbd",
      editorCallback: (editor) => {
        const selected = editor.getSelection();
        if (selected) {
          editor.replaceSelection(
            selected
              .split("+")
              .map((key) => `<kbd>${key.trim()}</kbd>`)
              .join("+"),
          );
          return;
        }
        const cursor = editor.getCursor();
        editor.replaceRange("<kbd></kbd>", cursor);
        editor.setCursor({ line: cursor.line, ch: cursor.ch + 5 });
      },
    });
    this.addCommand({
      id: "insert-age",
      name: "Insert age",
      editorCallback: (editor) => editor.replaceSelection("{age}"),
    });
    this.addCommand({
      id: "insert-logo",
      name: "Insert logo",
      editorCallback: (editor) =>
        new LogoModal(this.app, this.vaultView, editor).open(),
    });
    for (const [kind, name] of [
      ["post", "New post"],
      ["fave", "New fave"],
      ["use", "New use"],
      ["cv", "New CV entry"],
    ] as const) {
      this.addCommand({
        id: `new-${kind}`,
        name,
        callback: () => void this.createNote(kind),
      });
    }
    this.addCommand({
      id: "toggle-publish",
      name: "Toggle publish",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSitePath(file.path)) return false;
        if (checking) return true;
        void this.app.fileManager
          .processFrontMatter(file, (data) => {
            data.publish = data.publish !== true;
            new Notice(
              `rgo.pt: ${file.basename} ${data.publish ? "will be published" : "is a draft"}`,
            );
          })
          .then(() => this.updateStatus());
        return true;
      },
    });
    this.addCommand({
      id: "open-on-site",
      name: "Open on site",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSitePath(file.path)) return false;
        if (!checking) this.openOnSite(file.path);
        return true;
      },
    });
    this.addCommand({
      id: "check-note",
      name: "Check site note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSitePath(file.path)) return false;
        if (!checking) void this.showCheck();
        return true;
      },
    });
  }
}
