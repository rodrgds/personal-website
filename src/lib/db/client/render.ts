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
  list.append(
    el("span", { class: "head" }, stage.args[0] ?? ""),
    el("span"),
    el("span", { class: "head" }, stage.args[1] ?? ""),
  );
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

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** The label choice: the stage's last word if it is one, else the default. */
function labelChoice(stage: Stage): string {
  const options = COMMANDS.get(stage.name)?.options ?? [];
  const last = stage.args[stage.args.length - 1]?.toLowerCase() ?? "";
  return options.includes(last) ? last : (options[0] ?? "none");
}

function shortNumber(value: number): string {
  return value.toLocaleString("en", {
    maximumFractionDigits: Math.abs(value) < 10 ? 1 : 0,
  });
}

interface Tick {
  /** Position across the plot, 0 to 100. */
  at: number;
  text: string;
}

/**
 * A plot with its labels: y max and min on the left, ticks under it and the
 * column names in a caption. The plot is an SVG drawn on a 0-100 square.
 */
function chartFrame(
  plot: SVGSVGElement,
  y: { min: number; max: number } | null,
  ticks: Tick[],
  caption: string,
): HTMLElement {
  const frame = el("div", { class: "db-plot" });
  const yAxis = el("div", { class: "db-y" });
  if (y) {
    yAxis.append(
      el("span", {}, shortNumber(y.max)),
      el("span", {}, shortNumber(y.min)),
    );
  }
  const xAxis = el("div", { class: "db-x" });
  // Labels closer than 8% would overlap: keep the later ones.
  const spaced: Tick[] = [];
  for (const tick of [...ticks].reverse()) {
    const kept = spaced[spaced.length - 1];
    if (!kept || kept.at - tick.at >= 8) spaced.push(tick);
  }
  for (const tick of spaced.reverse()) {
    const label = el("span", {}, tick.text);
    label.style.left = `${tick.at}%`;
    if (tick.at < 4) label.classList.add("start");
    if (tick.at > 96) label.classList.add("end");
    xAxis.append(label);
  }
  frame.append(yAxis, el("div", { class: "db-area" }, plot), el("span"), xAxis);
  return el(
    "div",
    { class: "db-chart" },
    frame,
    el("p", { class: "axis" }, caption),
  );
}

/** A round dot that stays round on a stretched plot. */
function dot(x: number, y: number, kind: string): SVGPathElement {
  return svg("path", {
    d: `M ${x.toFixed(2)} ${y.toFixed(2)} l 0.001 0`,
    class: kind,
    "vector-effect": "non-scaling-stroke",
  });
}

/** Spread up to `count` indexes evenly over `length` rows. */
function evenly(length: number, count: number): number[] {
  if (length <= count) return [...Array(length).keys()];
  return [...Array(count).keys()].map((i) =>
    Math.round((i * (length - 1)) / (count - 1)),
  );
}

/** Row indexes where the year (4) or month (7) prefix of x changes. */
function changes(values: string[], prefix: number, most: number): number[] {
  const found: number[] = [];
  let last = "";
  values.forEach((value, index) => {
    const key = value.slice(0, prefix);
    if (key !== last) found.push(index);
    last = key;
  });
  const step = Math.ceil(found.length / most);
  return found.filter((_, i) => i % step === 0);
}

function monthLabel(value: string, withYear: boolean): string {
  const month = MONTHS[Number(value.slice(5, 7)) - 1] ?? value;
  return withYear ? `${month} ${value.slice(0, 4)}` : month;
}

function renderLine(result: QueryResult, stage: Stage): HTMLElement {
  const xi = columnIndex(result, stage.args[0] ?? "");
  const yi = columnIndex(result, stage.args[1] ?? "");
  const rows = result.rows;
  const ys = rows.map((row) => num(row[yi]));
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const numericX = rows.every((row) => Number.isFinite(row[xi]));
  const xs = rows.map((row, index) => (numericX ? num(row[xi]) : index));
  const xMin = Math.min(...xs);
  const xSpan = Math.max(...xs) - xMin || 1;
  const at = (index: number): number =>
    (((xs[index] ?? 0) - xMin) / xSpan) * 100;
  const height = (value: number): number => 96 - ((value - min) / span) * 92;
  const plot = svg("svg", {
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    class: "db-line",
    role: "img",
  });
  plot.append(
    svg("polyline", {
      points: rows
        .map((_, i) => `${at(i).toFixed(2)},${height(ys[i] ?? 0).toFixed(2)}`)
        .join(" "),
      fill: "none",
      stroke: "var(--accent)",
      "stroke-width": 2,
      "vector-effect": "non-scaling-stroke",
    }),
  );
  // Hover a point for its values.
  rows.forEach((row, i) => {
    const point = dot(at(i), height(ys[i] ?? 0), "db-hit");
    point.append(
      svg("title", {}, `${cellText(row[xi])}: ${cellText(row[yi])}`),
    );
    plot.append(point);
  });
  const labels = labelChoice(stage);
  const xText = rows.map((row) => cellText(row[xi]));
  const dates = xText.every((text) => /^\d{4}-\d{2}/.test(text));
  let indexes: number[] = [];
  if (labels === "values") indexes = evenly(rows.length, 6);
  else if (labels === "years") indexes = changes(xText, 4, 10);
  else if (labels === "months") indexes = changes(xText, 7, 12);
  const ticks = indexes.map((index, n) => {
    const text = xText[index] ?? "";
    return {
      at: at(index),
      text:
        labels === "years"
          ? text.slice(0, 4)
          : labels === "months" && dates
            ? monthLabel(text, n === 0 || text.slice(5, 7) === "01")
            : text,
    };
  });
  return chartFrame(
    plot,
    labels === "none" ? null : { min, max },
    ticks,
    `${stage.args[1]} by ${stage.args[0]}`,
  );
}

function renderScatter(result: QueryResult, stage: Stage): HTMLElement {
  const xi = columnIndex(result, stage.args[0] ?? "");
  const yi = columnIndex(result, stage.args[1] ?? "");
  const li = stage.args[2] ? columnIndex(result, stage.args[2]) : -1;
  const points = result.rows
    .filter((row) => row[xi] !== null && row[yi] !== null)
    .map((row) => ({
      x: num(row[xi]),
      y: num(row[yi]),
      label: li >= 0 ? cellText(row[li]) : "",
    }));
  const plot = svg("svg", {
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    class: "db-scatter",
    role: "img",
  });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = { min: Math.min(...xs), max: Math.max(...xs) };
  const y = { min: Math.min(...ys), max: Math.max(...ys) };
  const px = (value: number): number =>
    2 + ((value - x.min) / (x.max - x.min || 1)) * 96;
  const py = (value: number): number =>
    98 - ((value - y.min) / (y.max - y.min || 1)) * 96;
  // Least-squares trend line and the correlation it stands for.
  const n = points.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const p of points) {
    sxy += (p.x - mx) * (p.y - my);
    sxx += (p.x - mx) ** 2;
    syy += (p.y - my) ** 2;
  }
  let note = `${n} points`;
  if (n > 2 && sxx > 0 && syy > 0) {
    const slope = sxy / sxx;
    const line = (value: number): number => my + slope * (value - mx);
    plot.append(
      svg("line", {
        x1: px(x.min),
        y1: py(line(x.min)),
        x2: px(x.max),
        y2: py(line(x.max)),
        class: "db-trend",
        "vector-effect": "non-scaling-stroke",
      }),
    );
    const r = sxy / Math.sqrt(sxx * syy);
    const strength =
      Math.abs(r) < 0.1
        ? "no link"
        : `${Math.abs(r) < 0.3 ? "weak" : Math.abs(r) < 0.6 ? "moderate" : "strong"} ${r > 0 ? "rise" : "fall"}`;
    note += `; trend: ${strength} (r = ${r.toFixed(2)})`;
  }
  for (const p of points) {
    const point = dot(px(p.x), py(p.y), "db-dot");
    point.append(
      svg(
        "title",
        {},
        `${p.label ? `${p.label}: ` : ""}${stage.args[0]} ${p.x}, ${stage.args[1]} ${p.y}`,
      ),
    );
    plot.append(point);
  }
  const ticks = evenly(5, 5).map((i) => {
    const value = x.min + ((x.max - x.min) * i) / 4;
    return { at: px(value), text: shortNumber(value) };
  });
  return chartFrame(
    plot,
    y,
    ticks,
    `${stage.args[1]} (up) by ${stage.args[0]} (across). ${note}.`,
  );
}

const DAY_MS = 86_400_000;

function renderCalendar(result: QueryResult, stage: Stage): HTMLElement {
  const di = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const labels = labelChoice(stage);
  const byDay = new Map<string, number>();
  for (const row of result.rows) {
    const key = cellText(row[di]).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(key))
      byDay.set(key, (byDay.get(key) ?? 0) + num(row[vi]));
  }
  const keys = [...byDay.keys()].sort();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const last = new Date(
    Math.max(today.getTime(), Date.parse(keys[keys.length - 1] ?? "")) ||
      today.getTime(),
  );
  // From the first day with data, but always at least a year.
  const first = Math.min(
    Date.parse(keys[0] ?? "") || last.getTime(),
    last.getTime() - 364 * DAY_MS,
  );
  // Columns are weeks starting on Monday.
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY_MS;
  const days = Math.round((last.getTime() - start) / DAY_MS) + 1;
  const cells = [...Array(days).keys()].map((i) => {
    const day = new Date(start + i * DAY_MS).toISOString().slice(0, 10);
    return {
      day,
      value: byDay.get(day) ?? 0,
      col: Math.floor(i / 7),
      row: i % 7,
      inRange: start + i * DAY_MS >= first,
    };
  });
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
  const fillOf = (level: number): string =>
    level === 0
      ? "color-mix(in srgb, currentColor 10%, transparent)"
      : `color-mix(in srgb, var(--accent) ${level * 25}%, transparent)`;
  const size = 11;
  const pitch = 13;
  const top = labels === "both" || labels === "months" ? 16 : 0;
  const bottom = labels === "both" || labels === "years" ? 18 : 0;
  const cols = Math.ceil(days / 7);
  // Room after the last week for a month name that starts there.
  const width = cols * pitch + 20;
  const height = top + 7 * pitch + bottom;
  const root = svg("svg", {
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    class: "db-calendar",
    role: "img",
  });
  for (const c of cells) {
    if (!c.inRange) continue;
    const rect = svg("rect", {
      x: c.col * pitch,
      y: top + c.row * pitch,
      width: size,
      height: size,
      rx: 2,
      fill: fillOf(levelOf(c.value, quartiles)),
    });
    rect.append(svg("title", {}, `${c.day}: ${c.value}`));
    root.append(rect);
  }
  // Month names over the week each month starts in, years under the week
  // each year starts in.
  let lastMonthCol = -10;
  for (const c of cells) {
    if (c.row !== 0 && c !== cells[0]) continue;
    const week = cells.slice(c.col * 7, c.col * 7 + 7);
    const startsMonth =
      week.find((d) => d.day.endsWith("-01")) ?? (c === cells[0] ? c : null);
    if (!startsMonth) continue;
    if (top && c.col - lastMonthCol >= 3) {
      root.append(
        svg(
          "text",
          { x: c.col * pitch, y: 11, class: "db-cal-label" },
          MONTHS[Number(startsMonth.day.slice(5, 7)) - 1] ?? "",
        ),
      );
      lastMonthCol = c.col;
    }
    if (
      bottom &&
      (startsMonth.day.slice(5, 10) === "01-01" || c === cells[0])
    ) {
      root.append(
        svg(
          "text",
          {
            x: c.col * pitch,
            y: height - 4,
            class: "db-cal-label db-cal-year",
          },
          startsMonth.day.slice(0, 4),
        ),
      );
    }
  }
  const scroller = el("div", { class: "db-cal-scroll" }, root);
  const weekdays = el("div", { class: "db-cal-days" });
  weekdays.style.paddingTop = `${top}px`;
  if (labels !== "none") {
    for (const name of ["Mon", "", "Wed", "", "Fri", "", ""]) {
      weekdays.append(el("span", {}, name));
    }
  }
  // Open at today, like the old graph; scroll left for older years.
  requestAnimationFrame(() => {
    scroller.scrollLeft = scroller.scrollWidth;
  });
  const legend = el("span", { class: "db-legend" }, "less");
  for (const level of [0, 1, 2, 3, 4]) {
    const swatch = el("i");
    swatch.style.background = fillOf(level);
    legend.append(swatch);
  }
  legend.append("more");
  const total = cells.reduce((sum, c) => sum + c.value, 0);
  return el(
    "div",
    { class: "db-chart" },
    el("div", { class: "db-cal" }, weekdays, scroller),
    el(
      "p",
      { class: "axis" },
      `${total.toLocaleString("en")} ${stage.args[1]} from ${keys[0] ?? "-"} to ${keys[keys.length - 1] ?? "-"}, up to ${max.toLocaleString("en")} a day. `,
      legend,
    ),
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
  else if (name === "SCATTER" && display)
    out.append(renderScatter(capped, display));
  else if (name === "CALENDAR" && display)
    out.append(renderCalendar(capped, display));
  else if (name === "GALLERY" && display)
    out.append(renderGallery(capped, display));
  else if (name === "MUSCLES" && display)
    out.append(renderMusclesStage(capped, display));
  else out.append(renderTable(capped, Math.max(1, size), !limit));
  return out;
}
