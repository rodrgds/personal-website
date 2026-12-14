// The live preview pane: the page of the site note being written, rendered
// by the server from the note's current text (docs/vault-content.md, "Live
// preview"). The page runs in a sandboxed iframe without allow-same-origin,
// so it cannot reach Obsidian.

import {
  debounce,
  ItemView,
  MarkdownView,
  requestUrl,
  TFile,
  type WorkspaceLeaf,
} from "obsidian";

import { isSiteNote } from "./check";
import { MEDIA_JSON, MediaIndex } from "./media";
import {
  assetOf,
  Coalescer,
  dataUrlOf,
  headerOf,
  injectPreview,
  MAX_ASSET_BYTES,
  PageMessageSchema,
  PREVIEW_DEBOUNCE_MS,
  PREVIEW_TIMEOUT_MS,
  PREVIEW_URL,
  withTimeout,
} from "./preview";
import { SITE_URL } from "./site";

export const PREVIEW_VIEW = "rgo-site-preview";

export class PreviewView extends ItemView {
  private followed: TFile | null = null;
  private media = MediaIndex.parse(undefined);
  private path = "";
  private scrollY = 0;
  private rendered = false;
  private bar!: HTMLElement;
  private link!: HTMLAnchorElement;
  private state!: HTMLElement;
  private note!: HTMLElement;
  private frame!: HTMLIFrameElement;
  private readonly renders = new Coalescer(() => this.render());
  private readonly schedule = debounce(
    () => this.renders.trigger(),
    PREVIEW_DEBOUNCE_MS,
    true,
  );
  /** Data URLs of vault files already sent into the page, by path and mtime. */
  private readonly sent = new Map<string, string>();

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
  }

  getViewType(): string {
    return PREVIEW_VIEW;
  }

  getDisplayText(): string {
    return "Live preview";
  }

  getIcon(): string {
    return "eye";
  }

  async onOpen(): Promise<void> {
    const root = this.contentEl;
    root.empty();
    root.addClass("rgo-preview");
    this.bar = root.createDiv({ cls: "rgo-preview-bar" });
    this.link = this.bar.createEl("a", { cls: "rgo-preview-path" });
    this.link.addEventListener("click", (event) => {
      event.preventDefault();
      if (this.path) window.open(`${SITE_URL}${this.path}`);
    });
    this.state = this.bar.createSpan({ cls: "rgo-preview-state" });
    this.note = root.createDiv({ cls: "rgo-preview-note" });
    this.frame = root.createEl("iframe", { cls: "rgo-preview-frame" });
    // Never add allow-same-origin: the page must not reach Obsidian.
    this.frame.setAttribute("sandbox", "allow-scripts allow-popups");
    this.draw();

    const { workspace, vault } = this.app;
    this.registerEvent(
      workspace.on("active-leaf-change", (leaf) => {
        if (leaf && leaf !== this.leaf && leaf.view instanceof MarkdownView) {
          this.follow(leaf.view.file);
        }
      }),
    );
    this.registerEvent(
      workspace.on("file-open", (file) => {
        const active = workspace.getActiveViewOfType(MarkdownView);
        if (active && active.file === file) this.follow(file);
      }),
    );
    this.registerEvent(
      workspace.on("editor-change", (_editor, info) => {
        if (info.file && info.file === this.followed) this.schedule();
      }),
    );
    this.registerEvent(
      vault.on("modify", (file) => {
        if (file.path === MEDIA_JSON) this.schedule();
      }),
    );
    this.registerDomEvent(
      window,
      "message",
      (event) => void this.onMessage(event),
    );

    this.follow(workspace.getActiveViewOfType(MarkdownView)?.file ?? null);
  }

  async onClose(): Promise<void> {
    this.schedule.cancel();
    this.followed = null;
  }

  private follow(file: TFile | null): void {
    const next = file && isSiteNote(file.path) ? file : null;
    if (next === this.followed) return;
    this.followed = next;
    this.scrollY = 0;
    this.rendered = false;
    this.path = "";
    this.draw();
    if (next) {
      this.showState("Updating…");
      this.schedule.cancel();
      this.renders.trigger();
    }
  }

  /** The placeholder or the page, and the header line. */
  private draw(): void {
    const following = this.followed !== null;
    this.bar.toggle(following);
    this.frame.toggle(following && this.rendered);
    this.note.toggle(!following || !this.rendered);
    this.note.setText(
      following
        ? ""
        : "Open a note under site/ to see its page here as you write it.",
    );
    this.link.setText(this.path);
    this.link.toggle(this.path !== "");
  }

  private showState(text: string): void {
    this.state.setText(text);
  }

  private async currentText(file: TFile): Promise<string> {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view instanceof MarkdownView && view.file === file) {
        return view.editor.getValue();
      }
    }
    return this.app.vault.read(file);
  }

  private async render(): Promise<void> {
    const file = this.followed;
    if (!file) return;
    this.showState("Updating…");
    const mediaFile = this.app.vault.getFileByPath(MEDIA_JSON);
    const mediaText = mediaFile ? await this.app.vault.read(mediaFile) : null;
    const text = await this.currentText(file);
    let result:
      | { status: number; text: string; headers: Record<string, string> }
      | undefined;
    try {
      result = await withTimeout(
        requestUrl({
          url: PREVIEW_URL,
          method: "POST",
          contentType: "application/json",
          body: JSON.stringify({ path: file.path, text, media: mediaText }),
          throw: false,
        }),
        PREVIEW_TIMEOUT_MS,
      );
    } catch {
      result = undefined;
    }
    // The note changed while this was in flight: a newer render follows.
    if (this.followed !== file) return;
    if (!result) {
      this.showState("Can't reach the preview server (Tailscale)");
      return;
    }
    this.media = MediaIndex.parse(mediaText ?? undefined);
    const { status } = result;
    if (status === 200 || status === 422) {
      const path = headerOf(result.headers, "X-Rgo-Preview-Path");
      if (status === 200 && path) this.path = path;
      this.frame.srcdoc = injectPreview(result.text, this.scrollY);
      this.rendered = true;
      this.draw();
      this.showState(status === 422 ? "Frontmatter issues (422)" : "");
    } else {
      this.showState(`Preview refused (${status})`);
    }
  }

  private async onMessage(event: MessageEvent): Promise<void> {
    if (event.source !== this.frame?.contentWindow) return;
    const parsed = PageMessageSchema.safeParse(event.data);
    if (!parsed.success) return;
    const message = parsed.data;
    if (message.type === "rgo-preview-scroll") {
      this.scrollY = message.y;
      return;
    }
    const file = assetOf(message.src, this.media);
    const vaultFile = file
      ? this.app.vault.getFileByPath(`site/assets/${file.file}`)
      : null;
    if (!file || !vaultFile || vaultFile.stat.size > MAX_ASSET_BYTES) return;
    const key = `${vaultFile.path}:${vaultFile.stat.mtime}`;
    let dataUrl = this.sent.get(key);
    if (!dataUrl) {
      dataUrl = dataUrlOf(
        file.file,
        await this.app.vault.readBinary(vaultFile),
      );
      this.sent.set(key, dataUrl);
      if (this.sent.size > 24) {
        const oldest = this.sent.keys().next().value;
        if (oldest !== undefined) this.sent.delete(oldest);
      }
    }
    // "*": the sandboxed page has an opaque origin.
    this.frame.contentWindow?.postMessage(
      { type: "rgo-preview-asset", src: message.src, dataUrl },
      "*",
    );
  }
}
