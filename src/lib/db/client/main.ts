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
import { buildSchemaDiagram, buildSchemaList } from "./schema-view";
import { buildSyntax } from "./syntax-view";

type RailTab = "examples" | "tables" | "syntax";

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
  const app = byId("db-app");
  const dbShell = app.querySelector<HTMLElement>(".db-shell");
  const dbRail = byId("db-rail");
  const status = byId("status");
  const viewTitle = byId("view-title");
  const viewDesc = byId("view-desc");
  const output = byId("output");
  const errors = byId("errors");
  const presetsHost = byId("presets");
  const syntaxHost = byId("syntax");
  const schemaHost = byId("schema");
  const tablesListHost = byId("tables-list");
  const railExamples = byId("rail-examples");
  const railTables = byId("rail-tables");
  const railSyntax = byId("rail-syntax");
  const mobileExamplesDrawer = byId("mobile-examples");
  const mobileExamplesToggle = byId("toggle-examples");
  const mobileSyntaxDrawer = byId("mobile-syntax");
  const sqlDrawer = byId("sql-drawer");
  const toggleSqlButton = byId("toggle-sql");
  const openSyntaxButton = byId("open-syntax");
  const erdDialogNode = byId("erd-dialog");
  const erdDialog =
    erdDialogNode instanceof HTMLDialogElement ? erdDialogNode : null;

  const desktopQuery = matchMedia("(min-width: 62rem)");
  const railTabButtons = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-rail-tab]"),
  ];

  let sqlOpen = hashQuery() !== null;
  let activeRailTab: RailTab = "examples";
  let mobileExamplesOpen = false;
  let mobileSyntaxOpen = false;
  let fitSchema: () => void = () => {};

  function applyRailTab(): void {
    for (const button of railTabButtons) {
      button.setAttribute(
        "aria-selected",
        String(button.dataset.railTab === activeRailTab),
      );
    }
    railExamples.hidden = activeRailTab !== "examples";
    railTables.hidden = activeRailTab !== "tables";
    railSyntax.hidden = activeRailTab !== "syntax";
  }

  function syncTableHeight(): void {
    if (!desktopQuery.matches || !dbShell) {
      output.style.removeProperty("--table-max");
      return;
    }
    const shellTop = dbShell.getBoundingClientRect().top;
    const outTop = output.getBoundingClientRect().top;
    const railHeight = dbRail.offsetHeight;
    if (railHeight <= 0) return;
    const available = Math.max(
      224,
      Math.floor(railHeight - (outTop - shellTop)),
    );
    output.style.setProperty("--table-max", `${available}px`);
  }

  function syncPanels(): void {
    app.dataset.sqlOpen = String(sqlOpen);
    sqlDrawer.hidden = !sqlOpen;
    toggleSqlButton.setAttribute("aria-expanded", String(sqlOpen));
    toggleSqlButton.textContent = sqlOpen ? "Hide SQL" : "SQL";

    const desktop = desktopQuery.matches;
    if (desktop) {
      if (presetsHost.parentElement !== railExamples) {
        railExamples.append(presetsHost);
      }
      if (syntaxHost.parentElement !== railSyntax) {
        railSyntax.append(syntaxHost);
      }
      mobileExamplesDrawer.hidden = true;
      mobileSyntaxDrawer.hidden = true;
      applyRailTab();
    } else {
      if (presetsHost.parentElement !== mobileExamplesDrawer) {
        mobileExamplesDrawer.append(presetsHost);
      }
      if (syntaxHost.parentElement !== mobileSyntaxDrawer) {
        mobileSyntaxDrawer.append(syntaxHost);
      }
      mobileExamplesDrawer.hidden = !mobileExamplesOpen;
      mobileExamplesToggle.setAttribute(
        "aria-expanded",
        String(mobileExamplesOpen),
      );
      mobileSyntaxDrawer.hidden = !sqlOpen || !mobileSyntaxOpen;
    }
    openSyntaxButton.setAttribute(
      "aria-expanded",
      String(
        desktop
          ? sqlOpen && activeRailTab === "syntax"
          : sqlOpen && mobileSyntaxOpen,
      ),
    );
    requestAnimationFrame(syncTableHeight);
  }

  window.addEventListener("resize", syncTableHeight);
  const observer = new ResizeObserver(() => syncTableHeight());
  observer.observe(sqlDrawer);
  observer.observe(viewDesc);
  observer.observe(errors);
  observer.observe(dbRail);

  function setSqlOpen(open: boolean): void {
    sqlOpen = open;
    if (!open) {
      mobileSyntaxOpen = false;
    }
    syncPanels();
  }

  toggleSqlButton.addEventListener("click", () => setSqlOpen(!sqlOpen));
  mobileExamplesToggle.addEventListener("click", () => {
    mobileExamplesOpen = !mobileExamplesOpen;
    syncPanels();
  });
  openSyntaxButton.addEventListener("click", () => {
    if (desktopQuery.matches) {
      activeRailTab = activeRailTab === "syntax" ? "examples" : "syntax";
    } else {
      mobileSyntaxOpen = !mobileSyntaxOpen;
    }
    syncPanels();
  });

  for (const button of railTabButtons) {
    button.addEventListener("click", () => {
      const tab = button.dataset.railTab;
      if (tab === "examples" || tab === "tables" || tab === "syntax") {
        activeRailTab = tab;
        syncPanels();
      }
    });
  }
  desktopQuery.addEventListener("change", () => syncPanels());

  function openSchemaCanvas(): void {
    if (!erdDialog) return;
    erdDialog.showModal();
    requestAnimationFrame(() => fitSchema());
  }
  byId("open-erd").addEventListener("click", openSchemaCanvas);
  byId("open-erd-bar").addEventListener("click", openSchemaCanvas);
  byId("close-erd").addEventListener("click", () => erdDialog?.close());
  erdDialog?.addEventListener("click", (event) => {
    if (event.target === erdDialog) erdDialog.close();
  });

  syncPanels();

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

  const presetMeta = new Map<string, { label: string; description: string }>();
  const presetButtons = new Map<string, HTMLButtonElement>();
  for (const preset of PRESETS) {
    presetMeta.set(preset.sql.trim(), {
      label: preset.label,
      description: preset.description,
    });
  }

  const editorHost = byId("editor");
  editorHost.textContent = "";
  const initialSql = hashQuery() ?? PRESETS[0]?.sql ?? "";
  const view: EditorView = createEditor({
    parent: editorHost,
    doc: initialSql,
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

  function markActivePreset(sql: string): void {
    const trimmed = sql.trim();
    for (const [presetSql, button] of presetButtons) {
      button.classList.toggle("is-active", presetSql === trimmed);
    }
  }

  function setQuery(sql: string): void {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: sql },
    });
    markActivePreset(sql);
  }

  function run(
    options: {
      label?: string;
      description?: string;
      updateHash?: boolean;
    } = {},
  ): void {
    const text = view.state.doc.toString();
    const trimmed = text.trim();
    markActivePreset(text);
    const meta = presetMeta.get(trimmed);
    const label = options.label ?? meta?.label ?? "Custom query";
    const description = options.description ?? meta?.description ?? "";
    viewTitle.textContent = label;
    viewDesc.textContent = description;
    viewDesc.hidden = description === "";
    if (options.updateHash !== false) {
      history.replaceState(null, "", `#q=${encodeURIComponent(text)}`);
    }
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
      setSqlOpen(true);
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
        const tipText = title.textContent ?? "";
        title.parentElement?.setAttribute("data-tip", tipText);
        title.parentElement?.setAttribute("aria-label", tipText);
        title.remove();
      }
      status.textContent = `${result.rows.length.toLocaleString("en")} ${result.rows.length === 1 ? "row" : "rows"} · ${result.ms.toFixed(0)} ms`;
      syncTableHeight();
    } catch (error) {
      errors.append(
        el("p", {}, error instanceof Error ? error.message : String(error)),
      );
      status.textContent = "Failed.";
      setSqlOpen(true);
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

  byId("run").addEventListener("click", () => run());

  for (const group of PRESET_GROUPS) {
    const list = el("ul", { class: "preset-list" });
    for (const preset of group.presets) {
      const button = el(
        "button",
        {
          type: "button",
          class: "preset-btn",
          title: preset.description,
        },
        preset.label,
      );
      button.addEventListener("click", () => {
        setQuery(preset.sql);
        mobileExamplesOpen = false;
        syncPanels();
        run({ label: preset.label, description: preset.description });
      });
      presetButtons.set(preset.sql.trim(), button);
      list.append(el("li", {}, button));
    }
    presetsHost.append(
      el("section", { class: "preset-group" }, el("h3", {}, group.title), list),
    );
  }

  const runFromSchema = (sql: string): void => {
    if (erdDialog?.open) erdDialog.close();
    setQuery(sql);
    run();
  };

  fitSchema = buildSchemaDiagram(schemaHost, db, tables, runFromSchema);
  buildSchemaList(tablesListHost, db, tables, runFromSchema);

  // Syntax entries go on a new line at the end, where the next clause or
  // chart goes, with the cursor after them.
  buildSyntax(syntaxHost, (text) => {
    if (!sqlOpen) setSqlOpen(true);
    const end = view.state.doc.length;
    const insert = end === 0 ? text : `\n${text}`;
    view.dispatch({
      changes: { from: end, to: end, insert },
      selection: { anchor: end + insert.length },
    });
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

  /** Ask the model for a query; the server validates and repairs before replying. */
  async function writeQuery(text: string): Promise<void> {
    const button = ask.querySelector("button");
    if (button) button.disabled = true;
    errors.textContent = "";
    status.textContent = "Thinking...";
    try {
      let sql = await requestQuery({ question: text });
      const first = check(sql).problems[0];
      if (first) {
        status.textContent = "Refining query...";
        sql = await requestQuery({ question: text, sql, error: first.message });
      }
      setQuery(sql);
      run({ label: text });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not answer that.";
      errors.append(el("p", {}, message));
      status.textContent = "Failed.";
    } finally {
      if (button) button.disabled = false;
    }
  }

  window.addEventListener("hashchange", () => {
    const query = hashQuery();
    if (query !== null && query !== view.state.doc.toString()) {
      setQuery(query);
      run({ updateHash: false });
    }
  });

  // Always run the initial view so visitors land straight on real data.
  run({ updateHash: hashQuery() !== null });
}

void start();
