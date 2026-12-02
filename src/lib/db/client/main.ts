import type { Database } from "sql.js";
import type { EditorView } from "@codemirror/view";
import { forceLinting } from "@codemirror/lint";

import { analyze, openDatabase, readSchema, runQuery } from "./database";
import type { Analysis, TableInfo } from "./database";
import { isJsonObject, isJsonString } from "../../json";
import type { JsonValue } from "../../json";
import { el } from "./dom";
import { createEditor } from "./editor";
import { columnHints, enumColumns } from "./hints";
import { PRESET_GROUPS, PRESETS } from "./presets";
import { render } from "./render";
import { buildSchemaDiagram } from "./schema-view";
import { buildSyntax } from "./syntax-view";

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
  const enums = enumColumns(db, tables);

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
      const sql = analysis.pipeline.sql;
      output.append(
        render(result, analysis.pipeline.stages, {
          hints: columnHints(result, sql, tables, enums),
        }),
      );
      for (const title of output.querySelectorAll("svg title")) {
        const text = title.textContent ?? "";
        title.parentElement?.setAttribute("data-tip", text);
        title.parentElement?.setAttribute("aria-label", text);
        title.remove();
      }
      status.textContent = `${result.rows.length} rows, ${result.ms.toFixed(0)} ms`;
    } catch (error) {
      errors.append(
        el("p", {}, error instanceof Error ? error.message : String(error)),
      );
      status.textContent = "Failed.";
    }
  }

  // Chart hovers: SVG <title> tooltips come late or not at all in some
  // browsers, so their text moves to data-tip and shows at once.
  const tip = el("div", { class: "db-tip", role: "tooltip" });
  tip.hidden = true;
  document.body.append(tip);
  output.addEventListener("pointermove", (event) => {
    const node =
      event.target instanceof Element
        ? event.target.closest("[data-tip]")
        : null;
    const text = node?.getAttribute("data-tip");
    if (!text) {
      tip.hidden = true;
      return;
    }
    tip.textContent = text;
    tip.hidden = false;
    const x = Math.min(event.clientX + 14, innerWidth - tip.offsetWidth - 8);
    const y =
      event.clientY + 18 + tip.offsetHeight > innerHeight
        ? event.clientY - tip.offsetHeight - 10
        : event.clientY + 18;
    tip.style.translate = `${x}px ${y}px`;
  });
  output.addEventListener("pointerleave", () => {
    tip.hidden = true;
  });

  byId("run").addEventListener("click", run);
  const presets = byId("presets");
  for (const group of PRESET_GROUPS) {
    const row = el("p", {}, el("b", {}, group.title), " ");
    for (const preset of group.presets) {
      const button = el("button", { type: "button" }, preset.label);
      button.addEventListener("click", () => {
        setQuery(preset.sql);
        run();
      });
      row.append(button, " ");
    }
    presets.append(row);
  }
  // Schema and syntax are long: each opens on its button, one at a time.
  const toggles = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-panel]"),
  ];
  for (const toggle of toggles) {
    toggle.addEventListener("click", () => {
      for (const other of toggles) {
        const open =
          other === toggle && other.getAttribute("aria-expanded") !== "true";
        other.setAttribute("aria-expanded", String(open));
        byId(other.dataset.panel ?? "").hidden = !open;
      }
    });
  }
  buildSchemaDiagram(byId("schema"), db, tables, (sql) => {
    setQuery(sql);
    run();
    byId("editor").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // Syntax entries go on a new line at the end, where the next clause or
  // chart goes, with the cursor after them.
  buildSyntax(byId("syntax"), (text) => {
    const end = view.state.doc.length;
    const insert = end === 0 ? text : `\n${text}`;
    view.dispatch({
      changes: { from: end, insert },
      selection: { anchor: end + insert.length },
    });
    view.focus();
    byId("editor").scrollIntoView({ behavior: "smooth", block: "start" });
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
