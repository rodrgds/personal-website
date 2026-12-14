// Small dialogs: a text prompt, a choice, naming a new picture, the
// picture and logo pickers and the logo suggester that opens on `:` while
// typing.

import {
  App,
  Editor,
  EditorSuggest,
  Modal,
  Setting,
  SuggestModal,
  TFile,
  type EditorPosition,
  type EditorSuggestContext,
  type EditorSuggestTriggerInfo,
} from "obsidian";

import { isSitePath } from "./check";
import { logoQuery, rankLogos, type LogoChoice } from "./logos";
import { logoElement, type Vault } from "./render";

/** Ask for one line of text; undefined when cancelled. */
export function askText(
  app: App,
  title: string,
  value: string,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let answer: string | undefined;
    const modal = new Modal(app);
    modal.titleEl.setText(title);
    let text = value;
    const submit = (): void => {
      answer = text;
      modal.close();
    };
    new Setting(modal.contentEl).addText((input) => {
      input.setValue(value).onChange((next) => {
        text = next;
      });
      input.inputEl.addClass("rgo-prompt-input");
      input.inputEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.isComposing) {
          event.preventDefault();
          submit();
        }
      });
      window.setTimeout(() => input.inputEl.select(), 0);
    });
    new Setting(modal.contentEl).addButton((b) =>
      b.setButtonText("Save").setCta().onClick(submit),
    );
    modal.onClose = () => resolve(answer);
    modal.open();
  });
}

class ChoiceModal extends SuggestModal<string> {
  constructor(
    app: App,
    private readonly choices: readonly string[],
    private readonly done: (choice: string | undefined) => void,
  ) {
    super(app);
  }
  private chosen: string | undefined;
  getSuggestions(query: string): string[] {
    return this.choices.filter((choice) =>
      choice.toLowerCase().includes(query.toLowerCase()),
    );
  }
  renderSuggestion(choice: string, el: HTMLElement): void {
    el.setText(choice);
  }
  onChooseSuggestion(choice: string): void {
    this.chosen = choice;
  }
  onClose(): void {
    // onChooseSuggestion runs after onClose on some versions: wait a tick.
    window.setTimeout(() => this.done(this.chosen), 0);
  }
}

export function askChoice(
  app: App,
  placeholder: string,
  choices: readonly string[],
): Promise<string | undefined> {
  return new Promise((resolve) => {
    const modal = new ChoiceModal(app, choices, resolve);
    modal.setPlaceholder(placeholder);
    modal.open();
  });
}

/** Ask what to call a new picture, showing it and the file name it will
 * get (`fileName` of what is typed); undefined when cancelled. */
export function askAssetName(
  app: App,
  file: File,
  initial: string,
  fileName: (name: string) => string,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let answer: string | undefined;
    let text = initial;
    const modal = new Modal(app);
    modal.titleEl.setText("Name the picture");
    const body = modal.contentEl.createDiv({ cls: "rgo-name-asset" });
    const url = URL.createObjectURL(file);
    body.createEl("img", {
      cls: "rgo-name-asset-preview",
      attr: { src: url, alt: "" },
    });
    const saved = createEl("code");
    const show = (): void => saved.setText(`site/assets/${fileName(text)}`);
    const submit = (): void => {
      answer = text;
      modal.close();
    };
    new Setting(body)
      .setName("Name")
      .setDesc(
        file.name && initial
          ? `From ${file.name}`
          : "Pictures and logos are found by this name.",
      )
      .addText((input) => {
        input
          .setPlaceholder("augusta-labs")
          .setValue(initial)
          .onChange((next) => {
            text = next;
            show();
          });
        input.inputEl.addClass("rgo-prompt-input");
        input.inputEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter" && !event.isComposing) {
            event.preventDefault();
            submit();
          }
        });
        window.setTimeout(() => input.inputEl.select(), 0);
      });
    body
      .createDiv({ cls: "rgo-name-asset-file", text: "Saved as " })
      .append(saved);
    show();
    new Setting(body).addButton((b) =>
      b.setButtonText("Save").setCta().onClick(submit),
    );
    modal.onClose = () => {
      URL.revokeObjectURL(url);
      resolve(answer);
    };
    modal.open();
  });
}

/** Every picture listed in media.json, to pick one by name. */
class ImageModal extends SuggestModal<LogoChoice> {
  private chosen: string | undefined;
  constructor(
    app: App,
    private readonly vault: Vault,
    private readonly done: (file: string | undefined) => void,
  ) {
    super(app);
    this.setPlaceholder("Picture in site/assets");
  }
  getSuggestions(query: string): LogoChoice[] {
    const images = [...this.vault.media().byName.values()]
      .filter((file) => file.mimeType.startsWith("image/"))
      .map((file) => ({ file: file.file, alt: file.alt ?? "" }));
    return rankLogos(query, images, 50);
  }
  renderSuggestion(image: LogoChoice, el: HTMLElement): void {
    el.addClass("rgo-image-suggestion");
    el.createEl("img", {
      attr: { src: this.vault.resource(image.file) ?? "", alt: "" },
    });
    el.createSpan({ text: image.file });
    if (image.alt) el.createSpan({ cls: "rgo-logo-alt", text: image.alt });
  }
  onChooseSuggestion(image: LogoChoice): void {
    this.chosen = image.file;
  }
  onClose(): void {
    // onChooseSuggestion runs after onClose on some versions: wait a tick.
    window.setTimeout(() => this.done(this.chosen), 0);
  }
}

/** Pick a picture already in site/assets; its file name. */
export function pickImage(app: App, vault: Vault): Promise<string | undefined> {
  return new Promise((resolve) => new ImageModal(app, vault, resolve).open());
}

function logoChoices(vault: Vault): LogoChoice[] {
  return vault
    .media()
    .logos()
    .map((file) => ({ file: file.file, alt: file.alt ?? "" }));
}

function renderLogo(vault: Vault, logo: LogoChoice, el: HTMLElement): void {
  el.addClass("rgo-site", "rgo-logo-suggestion");
  el.append(logoElement(logo.file, vault));
  el.createSpan({ text: logo.file.replace(/\.[^.]+$/, "") });
  if (logo.alt && logo.alt !== logo.file.replace(/\.[^.]+$/, "")) {
    el.createSpan({ cls: "rgo-logo-alt", text: logo.alt });
  }
}

/** `:aug` then pick: inserts `![[augustalabs.png|logo]]`. */
export class LogoSuggest extends EditorSuggest<LogoChoice> {
  constructor(
    app: App,
    private readonly vault: Vault,
  ) {
    super(app);
    this.limit = 30;
  }

  onTrigger(
    cursor: EditorPosition,
    editor: Editor,
    file: TFile | null,
  ): EditorSuggestTriggerInfo | null {
    if (!file || !isSitePath(file.path)) return null;
    const before = editor.getLine(cursor.line).slice(0, cursor.ch);
    const found = logoQuery(before);
    if (!found) return null;
    return {
      start: { line: cursor.line, ch: found.start },
      end: cursor,
      query: found.query,
    };
  }

  getSuggestions(context: EditorSuggestContext): LogoChoice[] {
    return rankLogos(context.query, logoChoices(this.vault));
  }

  renderSuggestion(logo: LogoChoice, el: HTMLElement): void {
    renderLogo(this.vault, logo, el);
  }

  selectSuggestion(logo: LogoChoice): void {
    const context = this.context;
    if (!context) return;
    context.editor.replaceRange(
      `![[${logo.file}|logo]]`,
      context.start,
      context.end,
    );
  }
}

/** The same list as a command, for when typing `:` is not handy. */
export class LogoModal extends SuggestModal<LogoChoice> {
  constructor(
    app: App,
    private readonly vault: Vault,
    private readonly editor: Editor,
  ) {
    super(app);
    this.setPlaceholder("Logo");
  }
  getSuggestions(query: string): LogoChoice[] {
    return rankLogos(query, logoChoices(this.vault), 50);
  }
  renderSuggestion(logo: LogoChoice, el: HTMLElement): void {
    renderLogo(this.vault, logo, el);
  }
  onChooseSuggestion(logo: LogoChoice): void {
    this.editor.replaceSelection(`![[${logo.file}|logo]]`);
  }
}

/** The problems of a site note and what they mean. */
export class CheckModal extends Modal {
  constructor(
    app: App,
    private readonly title: string,
    private readonly summary: string,
    private readonly issues: string[],
  ) {
    super(app);
  }
  onOpen(): void {
    this.titleEl.setText(this.title);
    this.contentEl.addClass("rgo-check");
    this.contentEl.createEl("p", { text: this.summary });
    if (this.issues.length) {
      const list = this.contentEl.createEl("ul");
      for (const issue of this.issues)
        list.createEl("li").createEl("code", { text: issue });
    }
    this.contentEl.createEl("p", {
      cls: "rgo-check-rule",
      text: "Publishing: the site serves the text saved by Publish, not the note's latest edits. A note in a folder under site/ can be published only when its frontmatter matches that folder's schema; a published note with errors is skipped whole, never half shown.",
    });
  }
}

/** Asks to confirm an action; resolves true only on the confirm button. */
export function confirm(
  app: App,
  title: string,
  message: string,
  action: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    let answer = false;
    const modal = new (class extends Modal {
      onOpen(): void {
        this.titleEl.setText(title);
        this.contentEl.createEl("p", { text: message });
        new Setting(this.contentEl)
          .addButton((button) =>
            button
              .setButtonText(action)
              .setWarning()
              .onClick(() => {
                answer = true;
                this.close();
              }),
          )
          .addButton((button) =>
            button.setButtonText("Cancel").onClick(() => this.close()),
          );
      }
      onClose(): void {
        this.contentEl.empty();
        resolve(answer);
      }
    })(app);
    modal.open();
  });
}
