import type { Database } from "sql.js";

import type { ColumnInfo, TableInfo } from "./database";
import { el, svg } from "./dom";

// The schema as a diagram: one card per table or view, with lines from each
// REFERENCES column to the key it points at. Clicking a name runs a query
// that shows it: a table's rows, a column's values, or a join along a line.

const quote = (name: string): string =>
  /^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`;

/** A readable column to show beside a key, like workouts.title. */
function labelColumn(table: TableInfo | undefined): string | null {
  const names = table?.columns.map((column) => column.name) ?? [];
  return (
    ["title", "name", "label", "artist", "text"].find((name) =>
      names.includes(name),
    ) ?? null
  );
}

interface Stats {
  distinct: number;
  length: number;
}

function stats(db: Database, table: string, column: string): Stats {
  const row = db.exec(
    `SELECT count(DISTINCT ${quote(column)}), coalesce(avg(length(${quote(column)})), 0) FROM ${quote(table)}`,
  )[0]?.values[0];
  return { distinct: Number(row?.[0] ?? 0), length: Number(row?.[1] ?? 0) };
}

/** The query a click on a column runs. */
export function columnQuery(
  db: Database,
  tables: Map<string, TableInfo>,
  table: TableInfo,
  column: ColumnInfo,
): string {
  const t = quote(table.name);
  const c = quote(column.name);
  const target = column.references;
  if (target) {
    const label = labelColumn(tables.get(target.table));
    return `SELECT ${label ? `r.${quote(label)}, ` : ""}t.*
FROM ${t} t
JOIN ${quote(target.table)} r ON r.${quote(target.column)} = t.${c}
LIMIT 100`;
  }
  const incoming = [...tables.values()].flatMap((other) =>
    other.columns
      .filter(
        (candidate) =>
          candidate.references?.table === table.name &&
          candidate.references.column === column.name,
      )
      .map((candidate) => ({ table: other.name, column: candidate.name })),
  );
  const first = incoming[0];
  if (column.primaryKey && first) {
    const label = labelColumn(table);
    const extraLabel =
      label && label !== column.name ? `, p.${quote(label)}` : "";
    return `SELECT p.${c}${extraLabel}, count(o.${quote(first.column)}) AS ${quote(first.table)}
FROM ${t} p
LEFT JOIN ${quote(first.table)} o ON o.${quote(first.column)} = p.${c}
GROUP BY p.${c}
ORDER BY 3 DESC
LIMIT 50`;
  }
  const { distinct, length } = stats(db, table.name, column.name);
  if (distinct > 0 && distinct <= 40 && length <= 40) {
    return `SELECT ${c}, count(*) AS rows
FROM ${t}
GROUP BY ${c}
ORDER BY rows DESC
|> BAR(${c}, rows)`;
  }
  if (/int|real|num|float|double/i.test(column.type)) {
    return `SELECT min(${c}) AS min, avg(${c}) AS avg, max(${c}) AS max, count(${c}) AS rows
FROM ${t}`;
  }
  return `SELECT ${c}
FROM ${t}
WHERE ${c} IS NOT NULL
LIMIT 25`;
}

/** Cards ordered so tables joined by a line sit side by side. */
function arrange(tables: TableInfo[]): TableInfo[] {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const linked = new Map<string, Set<string>>();
  for (const table of tables) {
    for (const column of table.columns) {
      const target = column.references?.table;
      if (!target || target === table.name || !byName.has(target)) continue;
      for (const [from, to] of [
        [table.name, target],
        [target, table.name],
      ] as const) {
        const set = linked.get(from) ?? new Set();
        set.add(to);
        linked.set(from, set);
      }
    }
  }
  const placed = new Set<string>();
  const order: TableInfo[] = [];
  const place = (name: string): void => {
    const table = byName.get(name);
    if (!table || placed.has(name)) return;
    placed.add(name);
    order.push(table);
  };
  const rank = (table: TableInfo): number =>
    table.name.startsWith("_") ? 3 : table.type === "view" ? 2 : 1;
  const sorted = [...tables].sort((a, b) => rank(a) - rank(b));
  // Each group of linked tables goes in one run with its busiest table in
  // the middle (workouts, workout_sets, exercises), so lines stay short.
  const hubs = [...linked.keys()].sort(
    (a, b) => (linked.get(b)?.size ?? 0) - (linked.get(a)?.size ?? 0),
  );
  for (const hub of hubs) {
    if (placed.has(hub)) continue;
    const [first, ...rest] = [...(linked.get(hub) ?? [])].filter(
      (name) => !placed.has(name),
    );
    if (first) place(first);
    place(hub);
    for (const name of rest) place(name);
  }
  for (const table of sorted) place(table.name);
  return order;
}

export function buildSchemaDiagram(
  host: HTMLElement,
  db: Database,
  tables: TableInfo[],
  run: (sql: string) => void,
): () => void {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const ordered = arrange(tables);
  const lines = svg("svg", { class: "erd-lines", "aria-hidden": "true" });
  const stage = el("div", { class: "erd-stage" }, lines);
  const viewport = el("div", { class: "erd-viewport" }, stage);
  const zoomLabel = el("span", { class: "erd-zoom" }, "100%");
  const zoomOutBtn = el(
    "button",
    { type: "button", class: "erd-ctrl", title: "Zoom out" },
    "−",
  );
  const zoomInBtn = el(
    "button",
    { type: "button", class: "erd-ctrl", title: "Zoom in" },
    "+",
  );
  const fitBtn = el(
    "button",
    { type: "button", class: "erd-ctrl", title: "Fit all tables" },
    "Fit",
  );
  const resetBtn = el(
    "button",
    { type: "button", class: "erd-ctrl", title: "Reset layout" },
    "Reset",
  );
  const controls = el(
    "div",
    { class: "erd-controls" },
    zoomOutBtn,
    zoomLabel,
    zoomInBtn,
    fitBtn,
    resetBtn,
  );

  const rows = new Map<string, HTMLElement>();
  const cards = new Map<string, HTMLElement>();
  const positions = new Map<string, { x: number; y: number }>();
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let topZ = 1;
  let laidOut = false;

  function applyTransform(): void {
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    zoomLabel.textContent = `${Math.round(scale * 100)}%`;
  }

  function setCardPos(name: string, x: number, y: number): void {
    positions.set(name, { x, y });
    const card = cards.get(name);
    if (!card) return;
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
  }

  for (const table of ordered) {
    const count = Number(
      db.exec(`SELECT count(*) FROM ${quote(table.name)}`)[0]?.values[0]?.[0] ??
        0,
    );
    const tableQuery = `SELECT *\nFROM ${quote(table.name)}\nLIMIT 100`;
    let suppressClick = false;
    const name = el(
      "button",
      {
        type: "button",
        class: "erd-name",
        title: `Click to query · Drag to move\n${tableQuery}`,
      },
      el("span", {}, table.name),
      el(
        "small",
        {},
        `${table.type === "view" ? "view · " : ""}${count.toLocaleString("en")}`,
      ),
    );
    name.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      run(tableQuery);
    });
    const list = el("ul");
    for (const column of table.columns) {
      const marker = column.primaryKey ? "key" : column.references ? "ref" : "";
      const button = el(
        "button",
        {
          type: "button",
          class: `erd-column${marker ? ` is-${marker}` : ""}`,
          title: [
            column.description,
            column.references
              ? `→ ${column.references.table}.${column.references.column}`
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
        },
        el(
          "span",
          { class: "erd-mark" },
          marker === "key" ? "PK" : marker === "ref" ? "FK" : "",
        ),
        el("span", { class: "erd-col" }, column.name),
        el("span", { class: "erd-type" }, column.type.toLowerCase()),
      );
      button.addEventListener("click", () =>
        run(columnQuery(db, byName, table, column)),
      );
      const row = el("li", {}, button);
      rows.set(`${table.name}.${column.name}`, row);
      list.append(row);
    }
    const card = el(
      "article",
      {
        class: `erd-table is-${table.type}${table.name.startsWith("_") ? " is-meta" : ""}`,
        "data-table": table.name,
      },
      name,
    );
    if (table.description)
      card.append(el("p", { class: "erd-desc" }, table.description));
    card.append(list);

    // Drag a table by its header; short clicks still run the table query.
    name.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      const startX = event.clientX;
      const startY = event.clientY;
      const startPos = positions.get(table.name) ?? { x: 0, y: 0 };
      let moved = false;
      name.setPointerCapture(event.pointerId);
      const onMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!moved && Math.hypot(dx, dy) > 4) {
          moved = true;
          card.classList.add("is-dragging");
          card.style.zIndex = String(++topZ);
        }
        if (!moved) return;
        setCardPos(
          table.name,
          startPos.x + dx / scale,
          startPos.y + dy / scale,
        );
        drawLines();
      };
      const onUp = () => {
        name.removeEventListener("pointermove", onMove);
        name.removeEventListener("pointerup", onUp);
        name.removeEventListener("pointercancel", onUp);
        card.classList.remove("is-dragging");
        if (moved) suppressClick = true;
      };
      name.addEventListener("pointermove", onMove);
      name.addEventListener("pointerup", onUp);
      name.addEventListener("pointercancel", onUp);
    });

    cards.set(table.name, card);
    stage.append(card);
  }

  const links = tables.flatMap((table) =>
    table.columns.flatMap((column) =>
      column.references
        ? [
            {
              from: table.name,
              fromRow: `${table.name}.${column.name}`,
              to: column.references.table,
              toRow: `${column.references.table}.${column.references.column}`,
            },
          ]
        : [],
    ),
  );

  /** Pack cards in columns matched to the canvas aspect ratio so Fit stays readable. */
  function layoutCards(): void {
    const vw = viewport.clientWidth || 1000;
    const vh = viewport.clientHeight || 520;
    const cols = vw / vh >= 1.45 ? 6 : 4;
    const cardW = 224;
    const gapX = 44;
    const gapY = 20;
    const pad = 24;
    const colY = Array.from({ length: cols }, () => pad);
    ordered.forEach((table, index) => {
      const card = cards.get(table.name);
      if (!card) return;
      const col = index < cols ? index : colY.indexOf(Math.min(...colY));
      const x = pad + col * (cardW + gapX);
      const y = colY[col] ?? pad;
      setCardPos(table.name, x, y);
      const h = card.offsetHeight || 160;
      colY[col] = y + h + gapY;
    });
    laidOut = true;
  }

  /** Lines leave and enter on the facing sides in unscaled stage coordinates. */
  function drawLines(): void {
    if (scale === 0) return;
    const stageRect = stage.getBoundingClientRect();
    lines.replaceChildren();
    for (const link of links) {
      const a = rows.get(link.fromRow)?.getBoundingClientRect();
      const b = rows.get(link.toRow)?.getBoundingClientRect();
      if (!a || !b || a.width === 0 || b.width === 0) continue;
      const axL = (a.left - stageRect.left) / scale;
      const axR = (a.right - stageRect.left) / scale;
      const ay = (a.top + a.height / 2 - stageRect.top) / scale;
      const bxL = (b.left - stageRect.left) / scale;
      const bxR = (b.right - stageRect.left) / scale;
      const by = (b.top + b.height / 2 - stageRect.top) / scale;
      let path: string;
      if (Math.abs(axL - bxL) < 8) {
        const out = Math.max(axR, bxR) + 28;
        path = `M ${axR} ${ay} C ${out} ${ay}, ${out} ${by}, ${bxR} ${by}`;
      } else if (axL < bxL) {
        const mid = (axR + bxL) / 2;
        path = `M ${axR} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${bxL} ${by}`;
      } else {
        const mid = (axL + bxR) / 2;
        path = `M ${axL} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${bxR} ${by}`;
      }
      lines.append(
        svg("path", {
          d: path,
          "data-from": link.from,
          "data-to": link.to,
        }),
      );
    }
  }

  function fit(): void {
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    if (vw === 0 || vh === 0) return;
    if (!laidOut) layoutCards();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [name, card] of cards) {
      const pos = positions.get(name) ?? { x: 0, y: 0 };
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + (card.offsetWidth || 232));
      maxY = Math.max(maxY, pos.y + (card.offsetHeight || 160));
    }
    if (!Number.isFinite(minX)) return;
    const pad = 24;
    const contentW = maxX - minX + pad * 2;
    const contentH = maxY - minY + pad * 2;
    scale = Math.min(1, Math.max(0.35, Math.min(vw / contentW, vh / contentH)));
    tx = (vw - (maxX - minX) * scale) / 2 - minX * scale;
    ty = Math.max(pad, (vh - (maxY - minY) * scale) / 2) - minY * scale;
    applyTransform();
    drawLines();
  }

  function zoomAt(factor: number, cx: number, cy: number): void {
    const next = Math.min(1.8, Math.max(0.3, scale * factor));
    if (next === scale) return;
    const ratio = next / scale;
    tx = cx - (cx - tx) * ratio;
    ty = cy - (cy - ty) * ratio;
    scale = next;
    applyTransform();
  }

  // Pan by dragging the empty canvas.
  viewport.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest(".erd-table, .erd-controls")
    ) {
      return;
    }
    const startX = event.clientX;
    const startY = event.clientY;
    const startTx = tx;
    const startTy = ty;
    viewport.classList.add("is-panning");
    viewport.setPointerCapture(event.pointerId);
    const onMove = (moveEvent: PointerEvent) => {
      tx = startTx + (moveEvent.clientX - startX);
      ty = startTy + (moveEvent.clientY - startY);
      applyTransform();
    };
    const onUp = () => {
      viewport.classList.remove("is-panning");
      viewport.removeEventListener("pointermove", onMove);
      viewport.removeEventListener("pointerup", onUp);
      viewport.removeEventListener("pointercancel", onUp);
    };
    viewport.addEventListener("pointermove", onMove);
    viewport.addEventListener("pointerup", onUp);
    viewport.addEventListener("pointercancel", onUp);
  });

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms around the cursor.
  viewport.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomAt(factor, event.clientX - rect.left, event.clientY - rect.top);
    },
    { passive: false },
  );

  zoomInBtn.addEventListener("click", () =>
    zoomAt(1.2, viewport.clientWidth / 2, viewport.clientHeight / 2),
  );
  zoomOutBtn.addEventListener("click", () =>
    zoomAt(1 / 1.2, viewport.clientWidth / 2, viewport.clientHeight / 2),
  );
  fitBtn.addEventListener("click", () => fit());
  resetBtn.addEventListener("click", () => {
    layoutCards();
    fit();
  });

  // Hovering a card lights up its lines and the cards at their other ends.
  function highlight(name: string | null): void {
    for (const card of cards.values()) card.classList.remove("is-linked");
    for (const path of lines.querySelectorAll("path")) {
      const on =
        name !== null &&
        (path.dataset.from === name || path.dataset.to === name);
      path.classList.toggle("is-on", on);
      if (on) {
        cards.get(path.dataset.from ?? "")?.classList.add("is-linked");
        cards.get(path.dataset.to ?? "")?.classList.add("is-linked");
      }
    }
  }
  for (const [name, card] of cards) {
    card.addEventListener("pointerenter", () => highlight(name));
    card.addEventListener("pointerleave", () => highlight(null));
  }

  host.replaceChildren(controls, viewport);
  new ResizeObserver(() => {
    if (viewport.clientWidth === 0 || viewport.clientHeight === 0) return;
    if (!laidOut) {
      fit();
    } else {
      drawLines();
    }
  }).observe(viewport);

  return () => {
    if (viewport.clientWidth === 0 || viewport.clientHeight === 0) return;
    fit();
  };
}

/** Compact expandable table/column list for the workbench sidebar. */
export function buildSchemaList(
  host: HTMLElement,
  db: Database,
  tables: TableInfo[],
  run: (sql: string) => void,
): void {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const items: HTMLElement[] = [];

  for (const table of arrange(tables)) {
    const count = Number(
      db.exec(`SELECT count(*) FROM ${quote(table.name)}`)[0]?.values[0]?.[0] ??
        0,
    );
    const tableQuery = `SELECT *\nFROM ${quote(table.name)}\nLIMIT 100`;
    const runTable = el(
      "button",
      {
        type: "button",
        class: "tbl-run",
        title: tableQuery,
      },
      "Query",
    );
    runTable.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      run(tableQuery);
    });

    const summary = el(
      "summary",
      { class: "tbl-head" },
      el("span", { class: "tbl-name" }, table.name),
      el(
        "span",
        { class: "tbl-meta" },
        el("small", {}, count.toLocaleString("en")),
        runTable,
      ),
    );

    const list = el("ul", { class: "tbl-cols" });
    for (const column of table.columns) {
      const marker = column.primaryKey ? "key" : column.references ? "ref" : "";
      const button = el(
        "button",
        {
          type: "button",
          class: `erd-column${marker ? ` is-${marker}` : ""}`,
          title: [
            column.description,
            column.references
              ? `→ ${column.references.table}.${column.references.column}`
              : "",
          ]
            .filter(Boolean)
            .join("\n"),
        },
        el(
          "span",
          { class: "erd-mark" },
          marker === "key" ? "PK" : marker === "ref" ? "FK" : "",
        ),
        el("span", { class: "erd-col" }, column.name),
        el("span", { class: "erd-type" }, column.type.toLowerCase()),
      );
      button.addEventListener("click", () =>
        run(columnQuery(db, byName, table, column)),
      );
      list.append(el("li", {}, button));
    }

    const details = el(
      "details",
      {
        class: `tbl-item is-${table.type}${table.name.startsWith("_") ? " is-meta" : ""}`,
      },
      summary,
      ...(table.description
        ? [el("p", { class: "tbl-desc" }, table.description)]
        : []),
      list,
    );
    items.push(details);
  }

  host.replaceChildren(...items);
}
