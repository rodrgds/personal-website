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
    return `SELECT p.${c}${label ? `, p.${quote(label)}` : ""}, count(o.${quote(first.column)}) AS ${quote(first.table)}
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
): void {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const lines = svg("svg", { class: "erd-lines", "aria-hidden": "true" });
  const grid = el("div", { class: "erd-grid" });
  const rows = new Map<string, HTMLElement>();
  const cards = new Map<string, HTMLElement>();

  for (const table of arrange(tables)) {
    const count = Number(
      db.exec(`SELECT count(*) FROM ${quote(table.name)}`)[0]?.values[0]?.[0] ??
        0,
    );
    const tableQuery = `SELECT *\nFROM ${quote(table.name)}\nLIMIT 100`;
    const name = el(
      "button",
      { type: "button", class: "erd-name", title: tableQuery },
      el("span", {}, table.name),
      el(
        "small",
        {},
        `${table.type} · ${count.toLocaleString("en")} ${count === 1 ? "row" : "rows"}`,
      ),
    );
    name.addEventListener("click", () => run(tableQuery));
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
    cards.set(table.name, card);
    grid.append(card);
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

  /** Lines leave and enter on the facing sides; same-column ones loop out. */
  function draw(): void {
    const box = host.getBoundingClientRect();
    lines.setAttribute("width", String(box.width));
    lines.setAttribute("height", String(box.height));
    lines.replaceChildren();
    for (const link of links) {
      const a = rows.get(link.fromRow)?.getBoundingClientRect();
      const b = rows.get(link.toRow)?.getBoundingClientRect();
      if (!a || !b) continue;
      const ay = a.top + a.height / 2 - box.top;
      const by = b.top + b.height / 2 - box.top;
      let path: string;
      if (Math.abs(a.left - b.left) < 4) {
        const x = a.right - box.left;
        const out = x + 22;
        path = `M ${x} ${ay} C ${out} ${ay}, ${out} ${by}, ${x} ${by}`;
      } else if (a.left < b.left) {
        const x1 = a.right - box.left;
        const x2 = b.left - box.left;
        const mid = (x1 + x2) / 2;
        path = `M ${x1} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${x2} ${by}`;
      } else {
        const x1 = a.left - box.left;
        const x2 = b.right - box.left;
        const mid = (x1 + x2) / 2;
        path = `M ${x1} ${ay} C ${mid} ${ay}, ${mid} ${by}, ${x2} ${by}`;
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

  host.replaceChildren(grid, lines);
  new ResizeObserver(draw).observe(host);
  draw();
}
