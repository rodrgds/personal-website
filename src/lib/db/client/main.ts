import type { Database } from "sql.js";
import type { EditorView } from "@codemirror/view";
import { forceLinting } from "@codemirror/lint";

import {
  analyze,
  openDatabase,
  readSchema,
  runQuery,
  FUNCTIONS,
} from "./database";
import type { Analysis, TableInfo } from "./database";
import { isJsonObject, isJsonString } from "../../json";
import type { JsonValue } from "../../json";
import { el } from "./dom";
import { createEditor } from "./editor";
import { COMMANDS } from "./pipeline";
import { PRESETS } from "./presets";
import { render } from "./render";

function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

function hashQuery(): string | null {
  const match = /^#q=(.*)$/.exec(location.hash);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1] ?? "");
  } catch {
    return null;
  }
}

function buildSchemaPanel(
  tables: TableInfo[],
  insert: (name: string) => void,
): void {
  const panel = byId("schema-list");
  const word = (name: string, label = name): HTMLButtonElement => {
    const button = el("button", { type: "button", class: "name" }, label);
    button.addEventListener("click", () => insert(name));
    return button;
  };
  for (const table of tables) {
    const details = el("details");
    const summary = el(
      "summary",
      {},
      word(table.name),
      ` (${table.type}) `,
      table.description,
    );
    const list = el("dl");
    for (const column of table.columns) {
      list.append(
        el("dt", {}, word(column.name), ` ${column.type.toLowerCase()}`),
        el("dd", {}, column.description),
      );
    }
    details.append(summary, list);
    panel.append(details);
  }
  const fns = el("details");
  const fnList = el("dl");
  for (const fn of FUNCTIONS)
    fnList.append(el("dt", {}, word(fn.name, fn.usage)), el("dd", {}, fn.info));
  fns.append(el("summary", {}, "Helper functions"), fnList);
  const cmds = el("details");
  const cmdList = el("dl");
  for (const spec of COMMANDS.values())
    cmdList.append(el("dt", {}, spec.usage), el("dd", {}, spec.info));
  cmds.append(
    el("summary", {}, "Pipeline commands (end a query with |> COMMAND(args))"),
    cmdList,
  );
  panel.append(fns, cmds);
}

interface QueryRequest {
  question: string;
  sql?: string;
  error?: string;
}

async function requestQuery(body: QueryRequest): Promise<string> {
  const response = await fetch("/api/db-query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const reply: JsonValue = await response.json().catch(() => null);
  if (isJsonObject(reply) && isJsonString(reply.sql)) return reply.sql;
  throw new Error(
    isJsonObject(reply) && isJsonString(reply.error)
      ? reply.error
      : `Could not write a query (${response.status}).`,
  );
}

async function start(): Promise<void> {
  const status = byId("status");
  const output = byId("output");
  const errors = byId("errors");
  let db: Database;
  let tables: TableInfo[];
  try {
    db = await openDatabase("/db/rgo.sqlite");
    tables = readSchema(db).tables;
  } catch (error) {
    status.textContent =
      error instanceof Error ? error.message : "Could not open the database.";
    return;
  }
  status.textContent = "Ready.";

  let last: Analysis | null = null;
  const check = (text: string): Analysis => {
    last = analyze(db, text, tables);
    return last;
  };
  const editorHost = byId("editor");
  editorHost.textContent = "";
  const view: EditorView = createEditor({
    parent: editorHost,
    doc: hashQuery() ?? PRESETS[0]?.sql ?? "",
    tables,
    check: (text) => check(text).problems,
    columns: () => last?.columns ?? [],
    columnsOf: (sql) => {
      try {
        const statement = db.prepare(sql);
        const names = statement.getColumnNames();
        statement.free();
        return names;
      } catch {
        return [];
      }
    },
    onRun: () => run(),
  });

  function setQuery(sql: string): void {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: sql },
    });
  }

  function run(): void {
    const text = view.state.doc.toString();
    history.replaceState(null, "", `#q=${encodeURIComponent(text)}`);
    const analysis = check(text);
    errors.textContent = "";
    output.textContent = "";
    forceLinting(view);
    if (analysis.pipeline.sql === "") {
      status.textContent = "Write a query first.";
      return;
    }
    if (analysis.problems.length > 0) {
      const list = el("ul");
      for (const problem of analysis.problems)
        list.append(el("li", {}, problem.message));
      errors.append(list);
      status.textContent = "Not run.";
      return;
    }
    try {
      const result = runQuery(db, analysis.pipeline.sql);
      output.append(render(result, analysis.pipeline.stages));
      status.textContent = `${result.rows.length} rows, ${result.ms.toFixed(0)} ms`;
    } catch (error) {
      errors.append(
        el("p", {}, error instanceof Error ? error.message : String(error)),
      );
      status.textContent = "Failed.";
    }
  }

  byId("run").addEventListener("click", run);
  const presets = byId("presets");
  for (const preset of PRESETS) {
    const button = el("button", { type: "button" }, preset.label);
    button.addEventListener("click", () => {
      setQuery(preset.sql);
      run();
    });
    presets.append(button, " ");
  }
  buildSchemaPanel(tables, (name) => {
    view.dispatch(view.state.replaceSelection(name));
    view.focus();
  });
  const ask = byId("ask");
  const question = byId("question");
  if (ask instanceof HTMLFormElement && question instanceof HTMLInputElement) {
    ask.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = question.value.trim();
      if (text === "") return;
      void writeQuery(text);
    });
  }

  /** Ask the model for a query, check it, and send any error back once. */
  async function writeQuery(text: string): Promise<void> {
    const button = ask.querySelector("button");
    if (button) button.disabled = true;
    errors.textContent = "";
    status.textContent = "Writing the query...";
    try {
      let sql = await requestQuery({
        question: text,
        sql: view.state.doc.toString(),
      });
      const first = check(sql).problems[0];
      if (first) {
        status.textContent = "Fixing the query...";
        sql = await requestQuery({ question: text, sql, error: first.message });
      }
      setQuery(sql);
      run();
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : "Could not write a query.";
    } finally {
      if (button) button.disabled = false;
    }
  }

  window.addEventListener("hashchange", () => {
    const query = hashQuery();
    if (query !== null && query !== view.state.doc.toString()) {
      setQuery(query);
      run();
    }
  });
  if (hashQuery() !== null) run();
}

void start();
