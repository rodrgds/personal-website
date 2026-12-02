import { autocompletion, completionKeymap } from "@codemirror/autocomplete";
import type {
  Completion,
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { SQLite, sql } from "@codemirror/lang-sql";
import type { SQLNamespace } from "@codemirror/lang-sql";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { linter } from "@codemirror/lint";
import { tags } from "@lezer/highlight";
import type { Diagnostic } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";

import { FUNCTIONS } from "./database";
import type { TableInfo } from "./database";
import { COMMANDS } from "./pipeline";
import type { Problem } from "./pipeline";

export interface EditorOptions {
  parent: HTMLElement;
  doc: string;
  tables: TableInfo[];
  check: (text: string) => Problem[];
  columns: () => string[];
  onRun: () => void;
}

function buildSchema(tables: TableInfo[]): SQLNamespace {
  const schema: Record<string, SQLNamespace> = {};
  for (const table of tables) {
    schema[table.name] = {
      self: {
        label: table.name,
        type: table.type === "view" ? "class" : "type",
        info: table.description,
      },
      children: table.columns.map((column): Completion => ({
        label: column.name,
        type: "property",
        detail: column.type.toLowerCase(),
        info: column.description,
      })),
    };
  }
  return schema;
}

function extraSource(columns: () => string[]) {
  const commands: Completion[] = [...COMMANDS].map(([name, spec]) => ({
    label: name,
    type: "keyword",
    detail: spec.usage,
    info: spec.info,
    apply: `${name}(`,
  }));
  const functions: Completion[] = FUNCTIONS.map((fn) => ({
    label: fn.name,
    type: "function",
    detail: fn.usage,
    info: fn.info,
    apply: `${fn.name}(`,
  }));
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/\w*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;
    const before = context.state.doc.sliceString(0, context.pos);
    const pipe = before.lastIndexOf("|>");
    if (pipe < 0) {
      if (before[word.from - 1] === ".") return null;
      return { from: word.from, options: functions, validFor: /^\w*$/ };
    }
    const segment = before.slice(pipe + 2);
    if (segment.includes("(")) {
      return {
        from: word.from,
        options: columns().map((name): Completion => ({
          label: name,
          type: "property",
        })),
        validFor: /^\w*$/,
      };
    }
    return { from: word.from, options: commands, validFor: /^\w*$/ };
  };
}

/** SQL colours that read in both themes. */
const HIGHLIGHT = HighlightStyle.define([
  { tag: tags.keyword, color: "light-dark(#7c3aed, #c4b5fd)" },
  {
    tag: [tags.string, tags.special(tags.string)],
    color: "light-dark(#047857, #6ee7b7)",
  },
  {
    tag: [tags.number, tags.bool, tags.null],
    color: "light-dark(#b45309, #fbbf24)",
  },
  { tag: tags.comment, color: "GrayText", fontStyle: "italic" },
  { tag: [tags.operator, tags.punctuation], color: "GrayText" },
  { tag: tags.typeName, color: "light-dark(#0369a1, #7dd3fc)" },
]);

export function createEditor(options: EditorOptions): EditorView {
  const extra = extraSource(options.columns);
  return new EditorView({
    parent: options.parent,
    state: EditorState.create({
      doc: options.doc,
      extensions: [
        history(),
        sql({
          dialect: SQLite,
          schema: buildSchema(options.tables),
          upperCaseKeywords: true,
        }),
        syntaxHighlighting(HIGHLIGHT),
        EditorState.languageData.of(() => [{ autocomplete: extra }]),
        autocompletion(),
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
          ...completionKeymap,
          ...historyKeymap,
          ...defaultKeymap,
        ]),
        placeholder("SELECT * FROM faves"),
        EditorView.lineWrapping,
        EditorView.theme({
          "&": {
            backgroundColor: "Canvas",
            color: "CanvasText",
            fontSize: "0.9rem",
          },
          "&.cm-focused": { outline: "2px solid LinkText" },
          ".cm-content": {
            fontFamily: "ui-monospace, monospace",
            caretColor: "CanvasText",
            padding: "0.5rem 0",
          },
          ".cm-cursor": { borderLeftColor: "CanvasText" },
          ".cm-tooltip": {
            backgroundColor: "Canvas",
            color: "CanvasText",
            border: "1px solid GrayText",
          },
          ".cm-tooltip-autocomplete ul li[aria-selected]": {
            backgroundColor: "Highlight",
            color: "HighlightText",
          },
          ".cm-tooltip-lint": { maxWidth: "30rem" },
          ".cm-completionDetail": { opacity: "0.7" },
        }),
      ],
    }),
  });
}
