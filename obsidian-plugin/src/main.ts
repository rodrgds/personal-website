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
  setTooltip,
  TFile,
  type EditorPosition,
  type ObsidianProtocolData,
  type WorkspaceLeaf,
} from "obsidian";

import { folderOf } from "../../src/lib/vault/schemas";
import {
  checkNote,
  explain,
  isSiteNote,
  isSitePath,
  sitePath,
  type NoteCheck,
} from "./check";
import { windowTicker } from "./ages";
import { saveAssets } from "./assets";
import { Memo } from "./cache";
import { editorExtensions, type EditorHost } from "./editor";
import { isGalleryHeader } from "./gallery";
import { parseDeepLink, PROTOCOL_ACTION } from "./links";
import { SyncWatch, syncPollDelay } from "./livesync";
import { ASSETS, MEDIA_JSON, MediaIndex } from "./media";
import { PREVIEW_VIEW, PreviewView } from "./preview-view";
import { readingProcessor } from "./reading";
import { embedCard, type Vault } from "./render";
import { openTooltip, PageFieldsSchema, sitePageUrl } from "./site";
import {
  localStamp,
  notePathOf,
  parseSnapshot,
  serializeSnapshot,
  snapshotPath,
} from "./snapshot";
import { indicator } from "./status";
import { CV_KINDS, FAVE_KINDS, newNote, type NoteKind } from "./templates";
import {
  askChoice,
  askText,
  CheckModal,
  confirm,
  LogoModal,
  LogoSuggest,
  pickImage,
} from "./ui";

/** What drawing sees until media.json has been read. */
const NO_MEDIA = new MediaIndex();

export default class RgoSitePlugin extends Plugin {
  /** media.json, read on first use so notes outside site/ never load it. */
  private media: MediaIndex | undefined;
  private mediaLoading: Promise<MediaIndex> | undefined;
  /** `{age}` counters tick only while one is on screen. */
  private readonly ages = windowTicker();
  /** Each site note's check, while its file and snapshot are unchanged. */
  private readonly checks = new Memo<NoteCheck>();
  /** Notes in site/posts and site/cv by name, built when first needed and
   * dropped when a file is created, deleted or renamed. */
  private twins: Map<string, string[]> | undefined;
  private readonly extensions: Extension[] = [];
  private status: HTMLElement | undefined;
  /** The open note's check; undefined when it is not a site note. */
  private noteCheck: NoteCheck | undefined;
  /** What the status item shows now, to skip redrawing the same. */
  private drawn = "";
  /** LiveSync's state, read from its plugin instance. */
  private readonly sync = new SyncWatch(this.app, () => this.drawStatus());
  /** The "Open on rgo.pt" button of each note view that has one. */
  private readonly actions = new Map<MarkdownView, HTMLElement>();
  /** The "Publish" button of each note view that has one. */
  private readonly publishButtons = new Map<MarkdownView, HTMLElement>();
  /** The "Live preview" button of each note view that has one. */
  private readonly previewButtons = new Map<MarkdownView, HTMLElement>();
  /** The text each note's snapshot holds (null: no snapshot), by note path.
   * Dropped when the snapshot file changes. */
  private readonly snapshots = new Map<string, string | null>();
  /** The issues last told about, per note, so a notice shows once. */
  private readonly told = new Map<string, string>();

  private readonly vaultView: Vault = {
    media: () => {
      if (!this.media) void this.loadedMedia(true);
      return this.media ?? NO_MEDIA;
    },
    resource: (name) => {
      const file = this.app.vault.getFileByPath(`${ASSETS}/${name}`);
      return file ? this.app.vault.getResourcePath(file) : undefined;
    },
  };

  private readonly host: EditorHost = {
    vault: this.vaultView,
    ages: this.ages,
    save: (files) => this.saveAssets(files),
    ask: (title, value) => askText(this.app, title, value),
    choose: (placeholder, choices) => askChoice(this.app, placeholder, choices),
    pickImage: () => pickImage(this.app, this.vaultView),
  };

  async onload(): Promise<void> {
    this.extensions.push(editorExtensions(this.host));
    this.registerEditorExtension(this.extensions);
    this.registerView(PREVIEW_VIEW, (leaf) => new PreviewView(leaf));
    this.registerMarkdownPostProcessor(
      readingProcessor(this.vaultView, this.ages),
    );
    this.registerMarkdownCodeBlockProcessor("html-embed", (source, el, ctx) => {
      if (!isSiteNote(ctx.sourcePath)) {
        el.createEl("pre").createEl("code", { text: source });
        return;
      }
      el.append(embedCard(source, () => this.openOnSite(ctx.sourcePath)));
    });
    this.registerEditorSuggest(new LogoSuggest(this.app, this.vaultView));
    this.register(() => this.ages.dispose());

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file.path === MEDIA_JSON) this.mediaChanged();
        else if (file instanceof TFile && isSiteNote(file.path))
          this.checkLater(file);
        else this.onSnapshotChanged(file.path);
      }),
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        this.namesChanged(file.path);
        if (file.path === MEDIA_JSON) this.mediaChanged();
        else this.onSnapshotChanged(file.path);
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (!(file instanceof TFile)) return;
        this.namesChanged(file.path);
        this.checks.delete(file.path);
        this.onSnapshotChanged(file.path);
        void this.dropSnapshot(file.path);
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (!(file instanceof TFile)) return;
        this.namesChanged(oldPath);
        this.namesChanged(file.path);
        this.checks.delete(oldPath);
        this.onSnapshotChanged(oldPath);
        this.onSnapshotChanged(file.path);
        void this.moveSnapshot(oldPath, file.path);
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
    this.status.addEventListener("click", () => {
      if (this.noteCheck) void this.showCheck();
    });
    this.watchSync();
    this.app.workspace.onLayoutReady(() => {
      void this.updateStatus();
      this.updateActions();
    });
    this.registerEvent(
      this.app.workspace.on("layout-change", () => this.updateActions()),
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (isSiteNote(file.path)) this.updateActions();
      }),
    );
    this.register(() => {
      this.actions.forEach((button) => button.remove());
      this.actions.clear();
      this.publishButtons.forEach((button) => button.remove());
      this.publishButtons.clear();
      this.previewButtons.forEach((button) => button.remove());
      this.previewButtons.clear();
    });
    this.registerObsidianProtocolHandler(
      PROTOCOL_ACTION,
      (params) => void this.onDeepLink(params),
    );

    this.addCommands();
  }

  // ------------------------------------------------------------------------
  // Sync

  private watchSync(): void {
    const touch = (path: string): void => this.sync.touch(path);
    // After layout ready: the vault sends "create" for every file at start.
    this.app.workspace.onLayoutReady(() => {
      const vault = this.app.vault;
      this.registerEvent(vault.on("modify", (f) => touch(f.path)));
      this.registerEvent(vault.on("create", (f) => touch(f.path)));
      this.registerEvent(vault.on("delete", (f) => touch(f.path)));
      this.registerEvent(vault.on("rename", (f) => touch(f.path)));
      this.sync.poll();
    });
    this.registerDomEvent(window, "online", () => this.drawStatus());
    this.registerDomEvent(window, "offline", () => this.drawStatus());
    // A hidden window neither ticks nor polls; it catches up when shown.
    this.registerDomEvent(document, "visibilitychange", () => {
      this.ages.sync();
      if (document.visibilityState === "visible") this.sync.poll();
    });
    // Picks LiveSync up once it has loaded, and again if it reloads; its
    // status changes arrive through the subscription.
    const started = Date.now();
    let timer = 0;
    const schedule = (): void => {
      timer = window.setTimeout(
        () => {
          if (document.visibilityState === "visible") this.sync.poll();
          schedule();
        },
        syncPollDelay(this.sync.subscribedNow, Date.now() - started),
      );
    };
    schedule();
    this.register(() => {
      window.clearTimeout(timer);
      this.sync.dispose();
    });
  }

  // ------------------------------------------------------------------------
  // Media

  /** media.json, loading it on first use (and redrawing then when
   * `redraw`, since what was drawn used no media). */
  private loadedMedia(redraw = false): Promise<MediaIndex> {
    if (this.media) return Promise.resolve(this.media);
    this.mediaLoading ??= this.loadMedia(redraw);
    return this.mediaLoading;
  }

  /** media.json changed: reread it if it was ever read. */
  private mediaChanged(): void {
    if (this.media || this.mediaLoading) void this.loadMedia(true);
  }

  private async loadMedia(redraw = false): Promise<MediaIndex> {
    const file = this.app.vault.getFileByPath(MEDIA_JSON);
    const text = file ? await this.app.vault.read(file) : undefined;
    const media = MediaIndex.parse(text);
    this.media = media;
    this.mediaLoading = undefined;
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
          leaf.view.file &&
          isSiteNote(leaf.view.file.path) &&
          leaf.view.getMode() === "preview"
        ) {
          leaf.view.previewMode.rerender(true);
        }
      });
    }
    return media;
  }

  /** Name pictures, save them into site/assets and list them in
   * media.json; their new file names. */
  async saveAssets(files: File[]): Promise<string[]> {
    const names = await saveAssets(this.app, await this.loadedMedia(), files);
    if (names.length) await this.loadMedia(true);
    return names;
  }

  /** Pictures pasted or dropped into a site note go to site/assets. */
  private onFiles(
    event: Event,
    data: DataTransfer | null,
    editor: Editor,
    file: TFile | null,
  ): void {
    if (event.defaultPrevented || !file || !isSiteNote(file.path) || !data)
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
    // One picture goes where the cursor is.
    if (names.length === 1) {
      const embed = embeds[0] ?? "";
      editor.replaceRange(embed, at);
      editor.setCursor({ line: at.line, ch: at.ch + embed.length });
      return;
    }
    const text = ["> [!gallery]", ...embeds.map((e) => `> ${e}`)].join("\n");
    const blankBefore = line.trim() === "" ? "" : "\n\n";
    editor.replaceRange(
      `${blankBefore}${text}\n`,
      line.trim() === "" ? at : { line: at.line, ch: line.length },
    );
  }

  // ------------------------------------------------------------------------
  // Checks

  /** The note's check, reused while its file (mtime, size) and snapshot
   * are unchanged. */
  private async check(file: TFile): Promise<NoteCheck> {
    const snapshot = await this.snapshotText(file.path);
    const { mtime, size } = file.stat;
    const deps = [mtime, size, snapshot];
    const text = this.checks.has(file.path, deps)
      ? ""
      : await this.app.vault.cachedRead(file);
    const result = this.checks.get(file.path, deps, () =>
      checkNote(file.path, text, snapshot ?? undefined),
    );
    // Wikilinks resolve by note name across posts and CV entries.
    if (result.folder !== "posts" && result.folder !== "cv") return result;
    const twin = this.twinIndex()
      .get(file.basename)
      ?.find((path) => path !== file.path);
    if (!twin) return result;
    return {
      ...result,
      issues: [
        ...result.issues,
        `(name): ${twin} has the same name; links to ${file.basename} are ambiguous`,
      ],
    };
  }

  private twinIndex(): Map<string, string[]> {
    if (this.twins) return this.twins;
    const twins = new Map<string, string[]>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!/^site\/(posts|cv)\//.test(file.path)) continue;
      const paths = twins.get(file.basename) ?? [];
      paths.push(file.path);
      twins.set(file.basename, paths);
    }
    this.twins = twins;
    return twins;
  }

  /** A file appeared, went or moved: forget the names under site/. */
  private namesChanged(path: string): void {
    if (isSitePath(path)) this.twins = undefined;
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
    this.updateActions();
    const key = result.state === "changed" ? result.issues.join("\n") : "";
    const before = this.told.get(file.path) ?? "";
    if (key === before) return;
    this.told.set(file.path, key);
    if (key) {
      new Notice(
        `rgo.pt keeps the last published ${file.basename}: the changes have problems (${result.issues.slice(0, 3).join("; ")}${result.issues.length > 3 ? "…" : ""}). Fix them before publishing.`,
        10000,
      );
    } else if (before) {
      new Notice(`rgo.pt: the changes to ${file.basename} are valid again.`);
    }
  }

  private async updateStatus(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    this.render(
      file && isSiteNote(file.path) ? await this.check(file) : undefined,
    );
  }

  private render(result: NoteCheck | undefined): void {
    this.noteCheck = result?.state === "outside" ? undefined : result;
    this.drawStatus();
  }

  /** One item: a dot (green, yellow, red) and a label for the open note
   * on the site and for LiveSync; the tooltip says what each part means. */
  private drawStatus(): void {
    const status = this.status;
    if (!status) return;
    const shown = indicator(this.noteCheck, this.sync.state());
    const key = shown ? JSON.stringify(shown) : "";
    if (key === this.drawn) return;
    this.drawn = key;
    if (!shown) {
      status.hide();
      return;
    }
    status.show();
    status.empty();
    status.removeClass("is-ok", "is-pending", "is-problem");
    status.addClass(`is-${shown.tone}`);
    status.toggleClass("mod-clickable", this.noteCheck !== undefined);
    status.createSpan({ cls: "rgo-status-dot" });
    status.createSpan({ cls: "rgo-status-label", text: shown.label });
    setTooltip(status, shown.details.join("\n"), { placement: "top" });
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

  /** The note's page on rgo.pt and the button's tooltip; undefined when
   * the note has no page there. Read from the metadata cache, so it is
   * quick enough for command checks. */
  private pageOf(file: TFile): { url: string; tooltip: string } | undefined {
    const at = sitePath(file.path);
    const folder = at === undefined ? undefined : folderOf(at);
    if (!folder) return undefined;
    const frontmatter: unknown =
      this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
    const fields = PageFieldsSchema.safeParse(frontmatter);
    const url = sitePageUrl(
      folder,
      file.basename,
      fields.success ? fields.data : {},
    );
    const published = (this.snapshots.get(file.path) ?? null) !== null;
    return url ? { url, tooltip: openTooltip(folder, published) } : undefined;
  }

  private openOnSite(path: string): void {
    const file = this.app.vault.getFileByPath(path);
    const page = file ? this.pageOf(file) : undefined;
    if (!file || !page) {
      new Notice(
        "rgo.pt: this note has no page on rgo.pt (a post or CV entry needs a slug)",
      );
      return;
    }
    void this.check(file).then((result) => {
      if (result.state === "draft")
        new Notice(
          `rgo.pt: ${file.basename} is not published yet, so the page will not show it.`,
        );
      else if (result.state === "changed")
        new Notice(
          `rgo.pt: the page shows the last published ${file.basename}, not your changes.`,
        );
      window.open(page.url);
    });
  }

  /** Give each note view of a site page an "Open on rgo.pt" button. */
  private updateActions(): void {
    const views = new Set<MarkdownView>();
    this.app.workspace.getLeavesOfType("markdown").forEach((leaf) => {
      if (leaf.view instanceof MarkdownView) views.add(leaf.view);
    });
    for (const [view, button] of this.actions) {
      if (!views.has(view)) {
        button.remove();
        this.actions.delete(view);
      }
    }
    for (const [view, button] of this.publishButtons) {
      if (!views.has(view)) {
        button.remove();
        this.publishButtons.delete(view);
      }
    }
    for (const [view, button] of this.previewButtons) {
      if (!views.has(view)) {
        button.remove();
        this.previewButtons.delete(view);
      }
    }
    for (const view of views) {
      void this.updatePublishButton(view);
      const file = view.file;
      const previewable =
        !!file && isSiteNote(file.path) && !!sitePath(file.path);
      const preview = this.previewButtons.get(view);
      if (!previewable) {
        preview?.remove();
        this.previewButtons.delete(view);
      } else if (!preview) {
        this.previewButtons.set(
          view,
          view.addAction("eye", "Live preview", () => void this.openPreview()),
        );
      }
      // Learn whether the note is live, then draw its tooltip.
      if (file && isSiteNote(file.path) && !this.snapshots.has(file.path))
        void this.snapshotText(file.path).then(() => this.updateActions());
      const page = file ? this.pageOf(file) : undefined;
      let button = this.actions.get(view);
      if (!page) {
        button?.remove();
        this.actions.delete(view);
        continue;
      }
      if (!button) {
        button = view.addAction("globe", page.tooltip, () => {
          if (view.file) this.openOnSite(view.file.path);
        });
        this.actions.set(view, button);
      }
      setTooltip(button, page.tooltip);
    }
  }

  /** The note view's Publish button: there while the note is a draft or has
   * unpublished changes. */
  private async updatePublishButton(view: MarkdownView): Promise<void> {
    const file = view.file;
    const state =
      file && isSiteNote(file.path) && sitePath(file.path)
        ? (await this.check(file)).state
        : "outside";
    const wanted = state === "draft" || state === "changed";
    let button = this.publishButtons.get(view);
    if (!wanted || view.file !== file) {
      if (!wanted) {
        button?.remove();
        this.publishButtons.delete(view);
      }
      return;
    }
    if (!button) {
      button = view.addAction("upload", "Publish this note", () => {
        if (view.file) void this.publish(view.file);
      });
      this.publishButtons.set(view, button);
    }
    setTooltip(button, state === "draft" ? "Publish" : "Publish changes");
  }

  // ------------------------------------------------------------------------
  // Publishing

  /** The text of the note's snapshot, or null without one. Cached. */
  private async snapshotText(notePath: string): Promise<string | null> {
    const cached = this.snapshots.get(notePath);
    if (cached !== undefined) return cached;
    const path = snapshotPath(notePath);
    const file = path ? this.app.vault.getFileByPath(path) : null;
    const text = file
      ? (parseSnapshot(await this.app.vault.read(file))?.text ?? null)
      : null;
    this.snapshots.set(notePath, text);
    return text;
  }

  /** A snapshot file changed: forget its text and redraw. */
  private onSnapshotChanged(path: string): void {
    const note = notePathOf(path);
    if (!note) return;
    this.snapshots.delete(note);
    this.checks.delete(note);
    this.refreshLater();
  }

  private readonly refreshLater = debounce(
    () => {
      void this.updateStatus();
      this.updateActions();
    },
    300,
    true,
  );

  /** Write or replace `file`'s snapshot with `text`. */
  private async writeSnapshot(file: TFile, text: string): Promise<void> {
    const path = snapshotPath(file.path);
    if (!path) return;
    const body = serializeSnapshot(text);
    const existing = this.app.vault.getFileByPath(path);
    if (existing) await this.app.vault.modify(existing, body);
    else await this.app.vault.create(path, body);
    this.snapshots.set(file.path, text);
  }

  private async publish(file: TFile): Promise<void> {
    if (!isSiteNote(file.path) || !snapshotPath(file.path)) return;
    const result = await this.check(file);
    if (result.issues.length) {
      new CheckModal(
        this.app,
        file.basename,
        "Not published: fix these problems first.",
        result.issues,
      ).open();
      return;
    }
    if (result.state === "published") {
      new Notice(`rgo.pt: ${file.basename} is already published.`);
      return;
    }
    // The editor saves typing after a pause; publish what is on screen.
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView && leaf.view.file === file)
        await leaf.view.save();
    }
    await this.app.fileManager.processFrontMatter(file, (data) => {
      data.published = localStamp();
      delete data.publish;
    });
    await this.writeSnapshot(file, await this.app.vault.read(file));
    new Notice("Published: rgo.pt updates in about 2 minutes");
    await this.updateStatus();
    this.updateActions();
  }

  private async unpublish(file: TFile): Promise<void> {
    const path = snapshotPath(file.path);
    const snapshot = path ? this.app.vault.getFileByPath(path) : null;
    if (!snapshot) {
      new Notice(`rgo.pt: ${file.basename} is not published.`);
      return;
    }
    const yes = await confirm(
      this.app,
      `Unpublish ${file.basename}?`,
      "It leaves rgo.pt within about 2 minutes. The note stays in the vault as a draft.",
      "Unpublish",
    );
    if (!yes) return;
    await this.app.vault.delete(snapshot);
    this.snapshots.set(file.path, null);
    await this.app.fileManager.processFrontMatter(file, (data) => {
      delete data.published;
      delete data.publish;
    });
    new Notice(`rgo.pt: ${file.basename} unpublished.`);
    await this.updateStatus();
    this.updateActions();
  }

  /** A note was deleted (or moved out of site/): its snapshot goes too. */
  private async dropSnapshot(notePath: string): Promise<void> {
    const path = snapshotPath(notePath);
    const snapshot = path ? this.app.vault.getFileByPath(path) : null;
    if (snapshot) await this.app.vault.delete(snapshot);
  }

  /** A note was renamed or moved: its snapshot follows. */
  private async moveSnapshot(from: string, to: string): Promise<void> {
    const oldPath = snapshotPath(from);
    if (!oldPath || oldPath === snapshotPath(to)) return;
    const snapshot = this.app.vault.getFileByPath(oldPath);
    if (!snapshot) return;
    const newPath = snapshotPath(to);
    if (!newPath) {
      await this.app.vault.delete(snapshot);
    } else if (this.app.vault.getFileByPath(newPath)) {
      new Notice(`rgo.pt: ${newPath} already exists, so ${oldPath} stays.`);
    } else {
      await this.app.vault.rename(snapshot, newPath);
    }
    this.snapshots.delete(from);
    this.snapshots.delete(to);
  }

  /** Open `file`: focus a tab that already shows it, else open it here
   * when this tab is empty or shows it, in a new tab otherwise. */
  private async openFile(file: TFile): Promise<void> {
    const workspace = this.app.workspace;
    let shown: WorkspaceLeaf | undefined;
    workspace.iterateAllLeaves((leaf) => {
      if (
        !shown &&
        leaf.view instanceof MarkdownView &&
        leaf.view.file === file
      )
        shown = leaf;
    });
    if (shown) {
      await workspace.revealLeaf(shown);
      workspace.setActiveLeaf(shown, { focus: true });
      return;
    }
    const active = workspace.getActiveFile();
    const leaf = workspace.getLeaf(active && active !== file ? "tab" : false);
    await leaf.openFile(file, { active: true });
  }

  /** `obsidian://rgo-site?...` links from the website (links.ts). */
  private async onDeepLink(params: ObsidianProtocolData): Promise<void> {
    try {
      const link = parseDeepLink(params);
      if (link.kind === "error") {
        new Notice(`rgo.pt link: ${link.message}`);
        return;
      }
      if (link.kind === "new") {
        const file = await this.createNote(link.note);
        if (file) await this.openFile(file);
        return;
      }
      const file = this.app.vault.getFileByPath(link.path);
      if (!file) {
        new Notice(`rgo.pt link: no note at ${link.path}`);
        return;
      }
      await this.openFile(file);
    } catch (error) {
      new Notice(`rgo.pt link: could not open it (${String(error)})`);
    }
  }

  /** Ask for the details of a new note of `kind` and create it as a draft;
   * undefined when cancelled. */
  private async createNote(kind: NoteKind): Promise<TFile | undefined> {
    let variant = "";
    if (kind === "cv")
      variant = (await askChoice(this.app, "Kind of CV entry", CV_KINDS)) ?? "";
    if (kind === "fave")
      variant = (await askChoice(this.app, "Kind of fave", FAVE_KINDS)) ?? "";
    if ((kind === "cv" || kind === "fave") && !variant) return undefined;
    const title = await askText(
      this.app,
      kind === "use" || kind === "cv" ? "Name" : "Title",
      "",
    );
    if (!title?.trim()) return undefined;
    const note = newNote(kind, title.trim(), variant);
    let path = note.path;
    for (let n = 2; this.app.vault.getAbstractFileByPath(path); n += 1) {
      path = note.path.replace(/\.md$/, `-${n}.md`);
    }
    const folder = path.slice(0, path.lastIndexOf("/"));
    if (!this.app.vault.getFolderByPath(folder))
      await this.app.vault.createFolder(folder);
    return this.app.vault.create(path, note.content);
  }

  /** Show the live preview pane in the right sidebar. */
  private async openPreview(): Promise<void> {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(PREVIEW_VIEW)[0];
    if (!leaf) {
      const right = workspace.getRightLeaf(false);
      if (!right) return;
      await right.setViewState({ type: PREVIEW_VIEW, active: true });
      leaf = right;
    }
    await workspace.revealLeaf(leaf);
  }

  private addCommands(): void {
    this.addCommand({
      id: "open-live-preview",
      name: "Open live preview",
      callback: () => void this.openPreview(),
    });
    const inSite = (view: MarkdownView | null): boolean =>
      !!view?.file && isSiteNote(view.file.path);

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
        void this.loadedMedia().then(() =>
          new LogoModal(this.app, this.vaultView, editor).open(),
        ),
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
        callback: () =>
          void this.createNote(kind).then(
            (file) => file && this.app.workspace.getLeaf(false).openFile(file),
          ),
      });
    }
    for (const [id, name, run] of [
      ["publish", "Publish this note", (file: TFile) => this.publish(file)],
      [
        "unpublish",
        "Unpublish this note",
        (file: TFile) => this.unpublish(file),
      ],
    ] as const) {
      this.addCommand({
        id,
        name,
        checkCallback: (checking) => {
          const file = this.app.workspace.getActiveFile();
          if (!file || !isSiteNote(file.path)) return false;
          if (!checking) void run(file);
          return true;
        },
      });
    }
    this.addCommand({
      id: "open-on-site",
      name: "Open this note on rgo.pt",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !this.pageOf(file)) return false;
        if (!checking) this.openOnSite(file.path);
        return true;
      },
    });
    this.addCommand({
      id: "check-note",
      name: "Check site note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSiteNote(file.path)) return false;
        if (!checking) void this.showCheck();
        return true;
      },
    });
  }
}
