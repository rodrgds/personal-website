// Small dialogs: a text prompt, a choice, the logo picker and the logo
// suggester that opens on `:` while typing.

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
      choice.includes(query.toLowerCase()),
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
      text: "The publish rule: a note is served only when it is in a folder under site/, has publish: true, and its frontmatter matches that folder's schema. A note with errors is skipped whole, never half shown.",
    });
  }
}
