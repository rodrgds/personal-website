import {
  acceptCompletion,
  autocompletion,
  completionKeymap,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { SQLite, sql } from "@codemirror/lang-sql";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { linter } from "@codemirror/lint";
import { tags } from "@lezer/highlight";
import type { Diagnostic } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";

import { sqlCompletion } from "./complete";
import type { TableInfo } from "./database";
import type { Problem } from "./pipeline";

export interface EditorOptions {
  parent: HTMLElement;
  doc: string;
  tables: TableInfo[];
  check: (text: string) => Problem[];
  columns: () => string[];
  columnsOf: (sql: string) => string[];
  onRun: () => void;
}

/** SQL colours: the terminal palette, which follows the theme. */
const HIGHLIGHT = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--tc-key)", fontWeight: "700" },
  {
    tag: [tags.string, tags.special(tags.string)],
    color: "var(--tc-string)",
  },
  {
    tag: [tags.number, tags.bool, tags.null],
    color: "var(--tc-date)",
  },
  { tag: tags.comment, color: "var(--gray-color)", fontStyle: "italic" },
  { tag: [tags.operator, tags.punctuation], color: "var(--gray-color)" },
  { tag: tags.typeName, color: "var(--tc-tag)" },
]);

export function createEditor(options: EditorOptions): EditorView {
  return new EditorView({
    parent: options.parent,
    state: EditorState.create({
      doc: options.doc,
      extensions: [
        history(),
        sql({ dialect: SQLite }),
        syntaxHighlighting(HIGHLIGHT),
        // Our own completer replaces lang-sql's, which offers every SQLite
        // keyword everywhere.
        autocompletion({
          override: [
            sqlCompletion({
              tables: options.tables,
              columnsOf: options.columnsOf,
              resultColumns: options.columns,
            }),
          ],
        }),
        linter(
          (view): Diagnostic[] =>
            options.check(view.state.doc.toString()).map((problem) => ({
              from: Math.min(problem.from, view.state.doc.length),
              to: Math.min(
                Math.max(problem.to, problem.from + 1),
                view.state.doc.length,
              ),
              severity: "error",
              message: problem.message,
            })),
          { delay: 200 },
        ),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              options.onRun();
              return true;
            },
          },
          // Tab takes the selected completion; with none open it leaves
          // the editor as usual.
          { key: "Tab", run: acceptCompletion },
          ...completionKeymap,
          ...historyKeymap,
          ...defaultKeymap,
        ]),
        placeholder("SELECT * FROM faves"),
        EditorView.lineWrapping,
        EditorView.theme({
          "&": {
            backgroundColor: "var(--background-color)",
            color: "var(--text-color)",
            fontSize: "0.9rem",
          },
          // The box around it (.editor) shows focus; the content fills the
          // box so a click anywhere in it starts typing.
          "&.cm-focused": { outline: "none" },
          ".cm-content": {
            minHeight: "6rem",
            fontFamily: "var(--font-family)",
            caretColor: "var(--accent)",
            padding: "0.5rem 0",
          },
          ".cm-cursor": { borderLeftColor: "var(--accent)" },
          ".cm-tooltip": {
            backgroundColor: "var(--surface-color)",
            color: "var(--text-color)",
            border: "1px solid var(--border-color)",
          },
          ".cm-tooltip-autocomplete ul li[aria-selected]": {
            backgroundColor: "var(--accent)",
            color: "var(--background-color)",
          },
          "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
            backgroundColor: "var(--tc-selection)",
          },
          ".cm-tooltip-lint": { maxWidth: "30rem" },
          ".cm-completionDetail": { opacity: "0.7" },
        }),
      ],
    }),
  });
}
