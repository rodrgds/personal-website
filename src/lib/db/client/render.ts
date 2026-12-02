import type { SqlValue } from "sql.js";

import { el, svg } from "./dom";
import { renderMuscles } from "./muscles";
import { COMMANDS } from "./pipeline";
import type { Stage } from "./pipeline";
import type { QueryResult } from "./database";

const DEFAULT_PAGE = 200;

function levelOf(value: number, quartiles: number[]): number {
  if (value <= 0) return 0;
  return 1 + quartiles.filter((threshold) => value > threshold).length;
}

function columnIndex(result: QueryResult, name: string): number {
  const bare = name.replace(/^"|"$/g, "").toLowerCase();
  return result.columns.findIndex((column) => column.toLowerCase() === bare);
}

function cellText(value: SqlValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Uint8Array) return `[${value.length} bytes]`;
  return String(value);
}

function num(value: SqlValue | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Pictures: Directus files through /media, or links to image files. */
const IMAGE =
  /^((https?:\/\/[^/\s]+)?\/media\/[0-9a-f-]{36}|https?:\/\/\S+\.(png|jpe?g|webp|gif|avif|svg))(\?\S*)?$/i;
const MEDIA = /^(https?:\/\/[^/\s]+)?\/media\//;

function isImage(text: string): boolean {
  return IMAGE.test(text);
}

/** A smaller copy for a thumbnail, when the proxy can make one. */
function thumbnail(src: string, width: number): string {
  return MEDIA.test(src) && !src.includes("?") ? `${src}?width=${width}` : src;
}

function cell(value: SqlValue | undefined): HTMLTableCellElement {
  const td = document.createElement("td");
  if (value === null || value === undefined) {
    td.className = "null";
    td.textContent = "NULL";
    return td;
  }
  const full = cellText(value);
  // Number.isFinite is true only for numbers, never for numeric text.
  if (Number.isFinite(value)) {
    const n = Number(value);
    td.className = "num";
    // Long fractions (averages) read better rounded; the title keeps all.
    td.textContent = Number.isInteger(n)
      ? full
      : n.toLocaleString("en", { maximumFractionDigits: 2 });
    if (td.textContent !== full) td.title = full;
    return td;
  }
  if (isImage(full)) {
    td.className = "img";
    td.append(
      el(
        "a",
        { href: full, rel: "noopener", title: full },
        el("img", { src: thumbnail(full, 96), alt: "", loading: "lazy" }),
      ),
    );
    return td;
  }
  if (/^(https?:\/\/|\/)\S+$/.test(full)) {
    td.append(
      el(
        "a",
        { href: full, rel: "noopener", title: full },
        full.replace(/^https?:\/\//, "").slice(0, 60),
      ),
    );
    return td;
  }
  const flat = full.replace(/\s+/g, " ");
  td.textContent = flat.length > 140 ? `${flat.slice(0, 140)}...` : flat;
  if (full !== td.textContent) td.title = full;
  if (flat.length > 60) td.className = "long";
  return td;
}

function renderTable(
  result: QueryResult,
  pageSize: number,
  paged: boolean,
): HTMLElement {
  const wrap = el("div", { class: "db-table" });
  const table = el("table");
  const head = el("tr");
  // Number columns are right-aligned, headers included.
  result.columns.forEach((column, index) => {
    const numeric = result.rows.some((row) => Number.isFinite(row[index]));
    head.append(el("th", numeric ? { class: "num" } : {}, column));
  });
  table.append(el("thead", {}, head));
  const body = el("tbody");
  table.append(body);
  wrap.append(table);
  let shown = 0;
  const more = el("button", { type: "button" });
  const showMore = (): void => {
    const end = Math.min(result.rows.length, shown + pageSize);
    for (const row of result.rows.slice(shown, end)) {
      const tr = el("tr");
      result.columns.forEach((_, index) => tr.append(cell(row[index])));
      body.append(tr);
    }
    shown = end;
    const left = result.rows.length - shown;
    more.hidden = !paged || left <= 0;
    more.textContent = `Show more (${left} left)`;
  };
  more.addEventListener("click", showMore);
  showMore();
  const container = el("div");
  container.append(wrap, more);
  return container;
}

function renderBar(result: QueryResult, stage: Stage): HTMLElement {
  const label = columnIndex(result, stage.args[0] ?? "");
  const value = columnIndex(result, stage.args[1] ?? "");
  const max = Math.max(0, ...result.rows.map((row) => num(row[value])));
  const list = el("div", { class: "db-bars" });
  for (const row of result.rows) {
    const width = max > 0 ? (num(row[value]) / max) * 100 : 0;
    const bar = el("span", { class: "bar" });
    bar.style.width = `${width}%`;
    list.append(
      el(
        "span",
        { class: "label", title: cellText(row[label]) },
        cellText(row[label]),
      ),
      el("span", { class: "track" }, bar),
      el("span", { class: "value" }, cellText(row[value])),
    );
  }
  return list;
}

function renderLine(result: QueryResult, stage: Stage): HTMLElement {
  const xi = columnIndex(result, stage.args[0] ?? "");
  const yi = columnIndex(result, stage.args[1] ?? "");
  const rows = result.rows;
  const ys = rows.map((row) => num(row[yi]));
  const w = 600;
  const h = 200;
  const pad = { l: 8, r: 8, t: 14, b: 8 };
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const numericX = rows.every((row) => Number.isFinite(row[xi]));
  const xs = rows.map((row, index) => (numericX ? num(row[xi]) : index));
  const xMin = Math.min(...xs);
  const xSpan = Math.max(...xs) - xMin || 1;
  const points = rows.map((_, index) => {
    const x = pad.l + (((xs[index] ?? 0) - xMin) / xSpan) * (w - pad.l - pad.r);
    const y =
      pad.t + (1 - ((ys[index] ?? 0) - min) / span) * (h - pad.t - pad.b);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const root = svg("svg", {
    viewBox: `0 0 ${w} ${h}`,
    class: "db-line",
    role: "img",
  });
  root.append(
    svg("polyline", {
      points: points.join(" "),
      fill: "none",
      stroke: "var(--accent)",
      "stroke-width": 2,
      "vector-effect": "non-scaling-stroke",
    }),
  );
  const first = rows[0];
  const last = rows[rows.length - 1];
  const wrap = el("div", { class: "db-chart" }, root);
  wrap.append(
    el(
      "p",
      { class: "axis" },
      `${stage.args[1]}: min ${min}, max ${max}. ${stage.args[0]}: ${cellText(first?.[xi])} to ${cellText(last?.[xi])}.`,
    ),
  );
  return wrap;
}

function localDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function renderCalendar(result: QueryResult, stage: Stage): HTMLElement {
  const di = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const days = Number(stage.args[2] ?? 365);
  const byDay = new Map<string, number>();
  for (const row of result.rows) {
    const key = cellText(row[di]).slice(0, 10);
    byDay.set(key, (byDay.get(key) ?? 0) + num(row[vi]));
  }
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const offset = (start.getUTCDay() + 6) % 7;
  const cells: Array<{ day: string; value: number; col: number; row: number }> =
    [];
  for (let i = 0; i < days; i++) {
    const day = localDay(new Date(start.getTime() + i * 86400000));
    const slot = i + offset;
    cells.push({
      day,
      value: byDay.get(day) ?? 0,
      col: Math.floor(slot / 7),
      row: slot % 7,
    });
  }
  const max = Math.max(0, ...cells.map((c) => c.value));
  // Shade by quartile of the active days, like GitHub, so one huge day does
  // not wash out the rest.
  const active = cells
    .map((c) => c.value)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  const quartiles = [0.25, 0.5, 0.75].map(
    (q) => active[Math.floor(q * (active.length - 1))] ?? 0,
  );
  const size = 11;
  const gap = 2;
  const cols = Math.ceil((days + offset) / 7);
  const root = svg("svg", {
    viewBox: `0 0 ${cols * (size + gap)} ${7 * (size + gap)}`,
    class: "db-calendar",
    role: "img",
  });
  for (const c of cells) {
    const level = levelOf(c.value, quartiles);
    const fill =
      level === 0
        ? "color-mix(in srgb, currentColor 10%, transparent)"
        : `color-mix(in srgb, var(--accent) ${level * 25}%, transparent)`;
    const rect = svg("rect", {
      x: c.col * (size + gap),
      y: c.row * (size + gap),
      width: size,
      height: size,
      fill,
    });
    rect.append(svg("title", {}, `${c.day}: ${c.value}`));
    root.append(rect);
  }
  const total = cells.reduce((sum, c) => sum + c.value, 0);
  return el(
    "div",
    { class: "db-chart" },
    root,
    el("p", { class: "axis" }, `${total} in ${days} days, up to ${max} a day.`),
  );
}

function renderGallery(result: QueryResult, stage: Stage): HTMLElement {
  const ii = columnIndex(result, stage.args[0] ?? "");
  const ti = columnIndex(result, stage.args[1] ?? "");
  const grid = el("div", { class: "db-gallery" });
  for (const row of result.rows) {
    const src = cellText(row[ii]);
    if (!isImage(src) && !/^https?:\/\//.test(src)) continue;
    const title = cellText(row[ti]);
    grid.append(
      el(
        "figure",
        {},
        el("img", { src: thumbnail(src, 320), alt: title, loading: "lazy" }),
        el("figcaption", {}, title),
      ),
    );
  }
  return grid;
}

function renderMusclesStage(result: QueryResult, stage: Stage): HTMLElement {
  const mi = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const values = new Map<string, number>();
  for (const row of result.rows) {
    const key = cellText(row[mi]);
    values.set(key, (values.get(key) ?? 0) + num(row[vi]));
  }
  return renderMuscles(values);
}

export function render(result: QueryResult, stages: Stage[]): HTMLElement {
  const out = el("div");
  const display = stages.find((stage) => COMMANDS.get(stage.name)?.renders);
  const limit = stages.find((stage) => stage.name === "LIMIT");
  const paginate = stages.find((stage) => stage.name === "PAGINATE");
  const capped = limit
    ? { ...result, rows: result.rows.slice(0, Number(limit.args[0])) }
    : result;
  const size = paginate ? Number(paginate.args[0]) : DEFAULT_PAGE;
  const name = display?.name ?? "TABLE";
  if (result.rows.length === 0) {
    out.append(el("p", {}, "No rows."));
  } else if (name === "BAR" && display) out.append(renderBar(capped, display));
  else if (name === "LINE" && display) out.append(renderLine(capped, display));
  else if (name === "CALENDAR" && display)
    out.append(renderCalendar(capped, display));
  else if (name === "GALLERY" && display)
    out.append(renderGallery(capped, display));
  else if (name === "MUSCLES" && display)
    out.append(renderMusclesStage(capped, display));
  else out.append(renderTable(capped, Math.max(1, size), !limit));
  return out;
}
