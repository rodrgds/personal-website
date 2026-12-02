import type { SqlValue } from "sql.js";

import { el, svg } from "./dom";
import { renderMuscles } from "./muscles";
import { COMMANDS } from "./pipeline";
import type { Stage } from "./pipeline";
import type { QueryResult } from "./database";
import { COLOURS, colourOf, linkQuery, paint } from "./hints";
import type { Colour, ColumnHint, Link } from "./hints";
import { isJsonNumber, isJsonObject, isJsonString } from "../../json";
import type { JsonValue } from "../../json";

/** Rows the results table adds at a time as it scrolls. */
const BATCH = 50;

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

/** A word in a coloured pill; the same word always gets the same colour. */
function chip(text: string, href?: string): HTMLElement {
  const node = href
    ? el("a", { class: "chip", href, title: `Show ${text}` }, text)
    : el("span", { class: "chip" }, text);
  paint(node, colourOf(text));
  return node;
}

/** The items of a JSON list cell, or null when the text is not one. */
function listItems(text: string): JsonValue[] | null {
  if (!/^\[[\s\S]*\]$/.test(text)) return null;
  try {
    const parsed: JsonValue = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function linkHref(link: Link, value: string): string {
  return `#q=${encodeURIComponent(linkQuery(link, value))}`;
}

function listCell(
  td: HTMLTableCellElement,
  items: JsonValue[],
  hint: ColumnHint,
): void {
  td.className = "list";
  if (items.length === 0) {
    td.classList.add("null");
    td.textContent = "none";
    return;
  }
  for (const item of items) {
    if (isJsonString(item) || isJsonNumber(item)) {
      const text = String(item);
      td.append(
        chip(text, hint.link ? linkHref(hint.link, text) : undefined),
        " ",
      );
    } else if (isJsonObject(item)) {
      // Lists of pictures (Bluesky images) show the pictures.
      const src = [item.thumb, item.url, item.src].find(isJsonString);
      if (src && /^https?:\/\//.test(src)) {
        td.classList.add("img");
        td.append(
          el(
            "a",
            {
              href: isJsonString(item.fullsize) ? item.fullsize : src,
              rel: "noopener",
            },
            el("img", {
              src,
              alt: isJsonString(item.alt) ? item.alt : "",
              loading: "lazy",
            }),
          ),
        );
      } else {
        td.append(el("code", {}, JSON.stringify(item)), " ");
      }
    }
  }
}

const pad = (n: number): string => String(n).padStart(2, "0");

/**
 * Dates as people read them: "30 Nov 2026, 21:35", "30 Nov 2026" or
 * "Nov 2026". Times with a zone show in the viewer's; times without one
 * stay as written. Null for anything that is not a date.
 */
function readableDate(text: string): string | null {
  const stamp =
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(
      text,
    );
  if (stamp) {
    const zoned = stamp[5] !== undefined;
    const date = new Date(
      zoned ? text.replace(" ", "T") : `${stamp[1]}T${stamp[2]}Z`,
    );
    if (Number.isNaN(date.getTime())) return null;
    // Zoned times in the viewer's time; the rest exactly as written.
    const [day, month, year, hour, minute] = zoned
      ? [
          date.getDate(),
          date.getMonth(),
          date.getFullYear(),
          date.getHours(),
          date.getMinutes(),
        ]
      : [
          date.getUTCDate(),
          date.getUTCMonth(),
          date.getUTCFullYear(),
          date.getUTCHours(),
          date.getUTCMinutes(),
        ];
    return `${day} ${MONTHS[month] ?? ""} ${year}, ${pad(hour)}:${pad(minute)}`;
  }
  const plain = /^(\d{4})-(0[1-9]|1[0-2])(?:-(\d{2}))?$/.exec(text);
  if (!plain) return null;
  const month = MONTHS[Number(plain[2]) - 1] ?? "";
  return plain[3]
    ? `${Number(plain[3])} ${month} ${plain[1]}`
    : `${month} ${plain[1]}`;
}

const NO_HINT: ColumnHint = { chip: false, link: null };

function cell(
  value: SqlValue | undefined,
  hint: ColumnHint = NO_HINT,
): HTMLTableCellElement {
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
    if (!hint.link) return td;
  }
  const items = listItems(full);
  if (items) {
    listCell(td, items, hint);
    return td;
  }
  if (hint.link) {
    td.className = "key";
    td.textContent = "";
    // Long ids (UUIDs) are cut short; the title keeps all.
    td.append(
      el(
        "a",
        {
          href: linkHref(hint.link, full),
          title: `Show ${hint.link.table} ${full}`,
        },
        full.length > 12 ? `${full.slice(0, 8)}...` : full,
        " \u2192",
      ),
    );
    return td;
  }
  if (hint.chip) {
    td.append(chip(full));
    return td;
  }
  const date = readableDate(full);
  if (date) {
    td.className = "date";
    td.textContent = date;
    td.title = full;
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

/** One row with many columns reads better as a list of fields. */
function renderRecord(result: QueryResult, hints: ColumnHint[]): HTMLElement {
  const row = result.rows[0] ?? [];
  const body = el("tbody");
  result.columns.forEach((column, index) => {
    body.append(
      el(
        "tr",
        {},
        el("th", { scope: "row" }, column),
        cell(row[index], hints[index]),
      ),
    );
  });
  return el("div", { class: "db-table db-record" }, el("table", {}, body));
}

/**
 * The results table. It scrolls inside its own box and adds `batch` more
 * rows whenever the end of what is shown scrolls into view.
 */
function renderTable(
  result: QueryResult,
  hints: ColumnHint[],
  batch: number,
): HTMLElement {
  if (result.rows.length === 1 && result.columns.length >= 5)
    return renderRecord(result, hints);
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
  // An empty line after the rows: seeing it loads the next batch.
  const sentinel = el("div", { class: "db-more", "aria-hidden": "true" });
  wrap.append(table, sentinel);
  const total = result.rows.length;
  let shown = 0;
  const more = (): void => {
    const end = Math.min(total, shown + batch);
    for (const row of result.rows.slice(shown, end)) {
      const tr = el("tr");
      result.columns.forEach((_, index) =>
        tr.append(cell(row[index], hints[index])),
      );
      body.append(tr);
    }
    shown = end;
    if (shown >= total) {
      observer.disconnect();
      sentinel.remove();
    }
  };
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) more();
    },
    { root: wrap, rootMargin: "0px 0px 400px 0px" },
  );
  more();
  if (shown < total) observer.observe(sentinel);
  const container = el("div", { class: "db-tablebox" });
  container.append(wrap);
  return container;
}

function renderBar(result: QueryResult, stage: Stage): HTMLElement {
  const label = columnIndex(result, stage.args[0] ?? "");
  const value = columnIndex(result, stage.args[1] ?? "");
  const image = stage.args[2] ? columnIndex(result, stage.args[2]) : -1;
  const max = Math.max(0, ...result.rows.map((row) => num(row[value])));
  const list = el("div", {
    class: image >= 0 ? "db-bars has-img" : "db-bars",
  });
  list.append(
    el("span", { class: "head" }, stage.args[0] ?? ""),
    el("span"),
    el("span", { class: "head" }, stage.args[1] ?? ""),
  );
  for (const row of result.rows) {
    const labelText = cellText(row[label]);
    const valueText = cellText(row[value]);
    const width = max > 0 ? (num(row[value]) / max) * 100 : 0;
    const bar = el("span", {
      class: "bar",
      "data-tip": `${labelText}: ${valueText}`,
    });
    bar.style.width = `${width}%`;

    let labelNode: HTMLElement;
    if (image >= 0) {
      const src = cellText(row[image]);
      const thumb =
        src && isImage(src)
          ? el("img", {
              class: "bar-img",
              src: thumbnail(src, 96),
              alt: "",
              loading: "lazy",
            })
          : el("span", {
              class: "bar-img bar-img-empty",
              "aria-hidden": "true",
            });
      labelNode = el(
        "span",
        { class: "label-wrap", title: labelText },
        thumb,
        el("span", { class: "label" }, labelText),
      );
    } else {
      labelNode = el("span", { class: "label", title: labelText }, labelText);
    }

    list.append(
      labelNode,
      el("span", { class: "track" }, bar),
      el("span", { class: "value" }, valueText),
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
  return renderMuscles(values, stage.args[1] ?? "");
}

/**
 * Distinct colours for the categories of one chart, in palette order,
 * so two categories never share one the way hashed hues can.
 */
function palette(labels: string[]): Map<string, Colour> {
  const unique = [...new Set(labels)];
  return new Map(
    unique.map((label, i) => [
      label,
      COLOURS[i % COLOURS.length] ?? { hue: 215, sat: 1 },
    ]),
  );
}

/** Up to `most` slices; the rest are added up as "other". */
function slices(
  result: QueryResult,
  stage: Stage,
  most: number,
): { label: string; value: number }[] {
  const li = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const all = result.rows
    .map((row) => ({ label: cellText(row[li]), value: num(row[vi]) }))
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value);
  if (all.length <= most) return all;
  const rest = all.slice(most - 1).reduce((sum, slice) => sum + slice.value, 0);
  return [...all.slice(0, most - 1), { label: "other", value: rest }];
}

function renderPie(result: QueryResult, stage: Stage): HTMLElement {
  const parts = slices(result, stage, 10);
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const radius = 15.915; // A circumference of 100, so lengths are percents.
  const ring = svg("svg", {
    viewBox: "0 0 42 42",
    class: "db-pie",
    role: "img",
  });
  const legend = el("ul", { class: "db-legend-list" });
  let offset = 25; // Start at the top.
  const colours = palette(parts.map((part) => part.label));
  for (const part of parts) {
    const share = total > 0 ? (part.value / total) * 100 : 0;
    const colour = colours.get(part.label) ?? { hue: 215, sat: 1 };
    const arc = svg("circle", {
      cx: 21,
      cy: 21,
      r: radius,
      fill: "none",
      "stroke-width": 7,
      "stroke-dasharray": `${share} ${100 - share}`,
      "stroke-dashoffset": offset,
      class: "db-slice",
    });
    paint(arc, colour);
    arc.append(
      svg("title", {}, `${part.label}: ${part.value} (${share.toFixed(1)}%)`),
    );
    ring.append(arc);
    offset -= share;
    const swatch = el("i");
    paint(swatch, colour);
    legend.append(
      el(
        "li",
        {},
        swatch,
        el("span", {}, part.label),
        el(
          "span",
          { class: "num" },
          `${part.value.toLocaleString("en")} \u00b7 ${share.toFixed(0)}%`,
        ),
      ),
    );
  }
  ring.append(
    svg(
      "text",
      { x: 21, y: 22.5, "text-anchor": "middle", class: "db-pie-total" },
      shortNumber(total),
    ),
  );
  return el(
    "div",
    { class: "db-chart" },
    el("div", { class: "db-pie-wrap" }, ring, legend),
    el(
      "p",
      { class: "axis" },
      `${stage.args[1]} by ${stage.args[0]}, ${total.toLocaleString("en")} in all.`,
    ),
  );
}

function renderHistogram(result: QueryResult, stage: Stage): HTMLElement {
  const vi = columnIndex(result, stage.args[0] ?? "");
  const values = result.rows
    .map((row) => row[vi])
    .filter((value) => value !== null && Number.isFinite(Number(value)))
    .map(Number);
  const bins = Math.min(100, Math.max(1, Number(stage.args[1] ?? 10)));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = (max - min) / bins || 1;
  const counts = Array<number>(bins).fill(0);
  for (const value of values) {
    const bin = Math.min(bins - 1, Math.floor((value - min) / width));
    counts[bin] = (counts[bin] ?? 0) + 1;
  }
  const top = Math.max(1, ...counts);
  const plot = svg("svg", {
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    class: "db-hist",
    role: "img",
  });
  counts.forEach((count, i) => {
    const height = (count / top) * 96;
    const from = min + i * width;
    const bar = svg("rect", {
      x: (i * 100) / bins + 0.4,
      y: 100 - height,
      width: 100 / bins - 0.8,
      height,
    });
    bar.append(
      svg(
        "title",
        {},
        `${shortNumber(from)} to ${shortNumber(from + width)}: ${count} rows`,
      ),
    );
    plot.append(bar);
  });
  const ticks = evenly(bins + 1, 6).map((i) => ({
    at: (i * 100) / bins,
    text: shortNumber(min + i * width),
  }));
  const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return chartFrame(
    plot,
    { min: 0, max: top },
    ticks,
    `Rows (up) by ${stage.args[0]} (across), ${values.length} values in ${bins} bins. Median ${shortNumber(median)}, mean ${shortNumber(mean)}.`,
  );
}

const WEEK_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const MONTH_ORDER = MONTHS.map((month) => month.toLowerCase());

/** Categories in their natural order: weekdays, months, numbers, or a-z. */
function ordered(values: string[]): string[] {
  const unique = [...new Set(values)];
  const rank = (list: string[]) => (value: string) =>
    list.indexOf(value.slice(0, 3).toLowerCase());
  for (const list of [WEEK_ORDER, MONTH_ORDER]) {
    if (unique.every((value) => rank(list)(value) >= 0))
      return unique.sort((a, b) => rank(list)(a) - rank(list)(b));
  }
  if (unique.every((value) => value !== "" && Number.isFinite(Number(value))))
    return unique.sort((a, b) => Number(a) - Number(b));
  return unique.sort((a, b) => a.localeCompare(b));
}

function renderHeatmap(result: QueryResult, stage: Stage): HTMLElement {
  const xi = columnIndex(result, stage.args[0] ?? "");
  const yi = columnIndex(result, stage.args[1] ?? "");
  const vi = columnIndex(result, stage.args[2] ?? "");
  const values = new Map<string, number>();
  for (const row of result.rows) {
    const key = `${cellText(row[xi])}\u0000${cellText(row[yi])}`;
    values.set(key, (values.get(key) ?? 0) + num(row[vi]));
  }
  const xs = ordered(result.rows.map((row) => cellText(row[xi])));
  const ys = ordered(result.rows.map((row) => cellText(row[yi])));
  const max = Math.max(0, ...values.values());
  const grid = el("div", { class: "db-heat" });
  grid.style.gridTemplateColumns = `auto repeat(${xs.length}, minmax(0, 1fr))`;
  grid.append(el("span"));
  const every = Math.ceil(xs.length / 12);
  xs.forEach((x, i) =>
    grid.append(el("span", { class: "db-heat-x" }, i % every === 0 ? x : "")),
  );
  for (const y of ys) {
    grid.append(el("span", { class: "db-heat-y" }, y));
    for (const x of xs) {
      const value = values.get(`${x}\u0000${y}`) ?? 0;
      const box = el("span", {
        class: "db-heat-cell",
        "data-tip": `${y}, ${x}: ${value.toLocaleString("en")}`,
      });
      box.style.setProperty("--v", max > 0 ? (value / max).toFixed(3) : "0");
      grid.append(box);
    }
  }
  return el(
    "div",
    { class: "db-chart" },
    grid,
    el(
      "p",
      { class: "axis" },
      `${stage.args[2]} by ${stage.args[0]} (across) and ${stage.args[1]} (down), up to ${max.toLocaleString("en")}.`,
    ),
  );
}

/** Milliseconds for 'YYYY', 'YYYY-MM' or a full date; NaN otherwise. */
function timeOf(value: SqlValue | undefined): number {
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(cellText(value));
  if (!match) return Number.NaN;
  return Date.UTC(
    Number(match[1]),
    Number(match[2] ?? 1) - 1,
    Number(match[3] ?? 1),
  );
}

function renderTimeline(result: QueryResult, stage: Stage): HTMLElement {
  const li = columnIndex(result, stage.args[0] ?? "");
  const si = columnIndex(result, stage.args[1] ?? "");
  const ei = columnIndex(result, stage.args[2] ?? "");
  const ci = stage.args[3] ? columnIndex(result, stage.args[3]) : li;
  const now = Date.now();
  const spans = result.rows
    .map((row) => {
      const start = timeOf(row[si]);
      const ongoing = row[ei] === null || row[ei] === undefined;
      // A month-only end means the end of that month.
      const endText = cellText(row[ei]);
      let end = ongoing ? now : timeOf(row[ei]);
      if (/^\d{4}-\d{2}$/.test(endText))
        end = Date.UTC(
          Number(endText.slice(0, 4)),
          Number(endText.slice(5, 7)),
          1,
        );
      return {
        label: cellText(row[li]),
        group: cellText(row[ci]),
        start,
        end: Math.max(start, end),
        ongoing,
        from: readableDate(cellText(row[si])) ?? cellText(row[si]),
        to: ongoing ? "now" : (readableDate(endText) ?? endText),
      };
    })
    .filter((span) => Number.isFinite(span.start) && Number.isFinite(span.end));
  const min = Math.min(...spans.map((span) => span.start));
  const max = Math.max(...spans.map((span) => span.end));
  const range = max - min || 1;
  const at = (time: number): number => ((time - min) / range) * 100;
  const list = el("div", { class: "db-timeline" });
  const axis = el("div", { class: "db-x" });
  const firstYear = new Date(min).getUTCFullYear() + 1;
  const lastYear = new Date(max).getUTCFullYear();
  const step = Math.ceil((lastYear - firstYear + 1) / 10) || 1;
  for (let year = firstYear; year <= lastYear; year += step) {
    const label = el("span", {}, String(year));
    label.style.left = `${at(Date.UTC(year, 0, 1))}%`;
    axis.append(label);
  }
  const colours = palette(spans.map((span) => span.group));
  for (const span of spans) {
    const bar = el("span", {
      class: span.ongoing ? "db-span ongoing" : "db-span",
      "data-tip": `${span.label}: ${span.from} to ${span.to}`,
    });
    bar.style.left = `${at(span.start)}%`;
    bar.style.width = `max(4px, ${at(span.end) - at(span.start)}%)`;
    paint(bar, colours.get(span.group) ?? { hue: 215, sat: 1 });
    list.append(
      el("span", { class: "label", title: span.label }, span.label),
      el("span", { class: "track" }, bar),
    );
  }
  list.append(el("span"), axis);
  const running = spans.filter((span) => span.ongoing).length;
  const groups = stage.args[3]
    ? el(
        "p",
        { class: "db-groups" },
        ...[...colours].flatMap(([group, colour]) => {
          const key = chip(group);
          paint(key, colour);
          return [key, " "];
        }),
      )
    : "";
  return el(
    "div",
    { class: "db-chart" },
    groups,
    list,
    el(
      "p",
      { class: "axis" },
      `${spans.length} rows, each from its ${stage.args[1]} to its ${stage.args[2]}. ${running} still going: their bars fade out at today.`,
    ),
  );
}

function renderTree(result: QueryResult, stage: Stage): HTMLElement {
  const [ii, pi, li] = stage.args
    .slice(0, 3)
    .map((arg) => columnIndex(result, arg));
  const ni = stage.args[3] ? columnIndex(result, stage.args[3]) : -1;
  const ui = stage.args[4] ? columnIndex(result, stage.args[4]) : -1;
  const nodes = result.rows.map((row) => ({
    id: cellText(row[ii ?? 0]),
    parent: cellText(row[pi ?? 0]),
    label: cellText(row[li ?? 0]),
    note: ni >= 0 ? cellText(row[ni]) : "",
    link: ui >= 0 ? cellText(row[ui]) : "",
  }));
  const ids = new Set(nodes.map((node) => node.id));
  const children = new Map<string, typeof nodes>();
  for (const node of nodes) {
    const key = node.parent !== "" && ids.has(node.parent) ? node.parent : "";
    children.set(key, [...(children.get(key) ?? []), node]);
  }
  // Each row is drawn once, so a parent loop cannot recurse forever.
  const drawn = new Set<string>();
  const branch = (parent: string): HTMLUListElement => {
    const list = el("ul");
    for (const node of children.get(parent) ?? []) {
      if (drawn.has(node.id)) continue;
      drawn.add(node.id);
      const label = /^(https?:\/\/|\/)\S+$/.test(node.link)
        ? el("a", { href: node.link, rel: "noopener" }, node.label)
        : el("span", {}, node.label);
      const item = el("li", {}, label);
      if (node.note)
        item.append(el("span", { class: "note" }, ` ${node.note}`));
      if (children.has(node.id)) item.append(branch(node.id));
      list.append(item);
    }
    return list;
  };
  const tree = branch("");
  tree.className = "db-tree";
  return el(
    "div",
    { class: "db-chart" },
    tree,
    el(
      "p",
      { class: "axis" },
      `${drawn.size} rows, each under the row its ${stage.args[1]} names.`,
    ),
  );
}

const FULL_BY_DEFAULT = new Set(["TABLE", "CALENDAR", "TIMELINE"]);

export interface RenderOptions {
  hints: ColumnHint[];
}

export function render(
  result: QueryResult,
  stages: Stage[],
  options: RenderOptions,
): HTMLElement {
  const out = el("div");
  const display = stages.find((stage) => COMMANDS.get(stage.name)?.renders);
  const limit = stages.find((stage) => stage.name === "LIMIT");
  const paginate = stages.find((stage) => stage.name === "PAGINATE");
  const capped = limit
    ? { ...result, rows: result.rows.slice(0, Number(limit.args[0])) }
    : result;
  const batch = paginate ? Math.max(1, Number(paginate.args[0])) : BATCH;
  const name = display?.name ?? "TABLE";
  // Tables, calendars and timelines reach past the text column unless
  // WIDTH(text) says otherwise; other charts stay in it unless WIDTH(full).
  const width = stages.find((stage) => stage.name === "WIDTH");
  const record =
    name === "TABLE" && capped.rows.length === 1 && capped.columns.length >= 5;
  const full = width
    ? (width.args[0]?.toLowerCase() ?? "full") === "full"
    : FULL_BY_DEFAULT.has(name) && !record;
  if (full) out.classList.add("db-full");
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
  else if (name === "PIE" && display) out.append(renderPie(capped, display));
  else if (name === "HISTOGRAM" && display)
    out.append(renderHistogram(capped, display));
  else if (name === "HEATMAP" && display)
    out.append(renderHeatmap(capped, display));
  else if (name === "TIMELINE" && display)
    out.append(renderTimeline(capped, display));
  else if (name === "TREE" && display) out.append(renderTree(capped, display));
  else out.append(renderTable(capped, options.hints, batch));
  return out;
}
