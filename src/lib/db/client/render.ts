import type { SqlValue } from "sql.js";

import { icon, type IconName } from "../../icons";
import { onThemeChange } from "../../theme";
import { el, svg } from "./dom";
import {
  MONTHS,
  cellText,
  chartFrame,
  changes,
  columnIndex,
  dot,
  evenly,
  labelChoice,
  labelRoom,
  monthLabel,
  num,
  ordered,
  palette,
  shortNumber,
} from "./chart-kit";
import {
  renderBox,
  renderBubbles,
  renderColumns,
  renderProgress,
  renderRadial,
  renderStream,
  renderTreemap,
  renderVenn,
  renderCorrelate,
  renderWords,
} from "./charts";
import { renderMuscles } from "./muscles";
import { COMMANDS } from "./pipeline";
import type { Stage } from "./pipeline";
import type { QueryResult } from "./database";
import { colourOf, linkQuery, paint } from "./hints";
import type { ColumnHint, Link } from "./hints";
import { isJsonNumber, isJsonObject, isJsonString } from "../../json";
import type { JsonValue } from "../../json";

/** Rows on one page of the results table. */
const PAGE = 25;

function levelOf(value: number, quartiles: number[]): number {
  if (value <= 0) return 0;
  return 1 + quartiles.filter((threshold) => value > threshold).length;
}

/** Pictures: Directus files through /media, or links to image files. */
const IMAGE =
  /^((https?:\/\/[^/\s]+)?\/media\/[0-9a-f-]{36}|\/cover\/[0-9a-f]{32}\.\w+\.webp|https?:\/\/\S+\.(png|jpe?g|webp|gif|avif|svg))(\?\S*)?$/i;
const MEDIA = /^(https?:\/\/[^/\s]+)?\/media\//;

function isImage(text: string): boolean {
  return IMAGE.test(text);
}

/** A smaller copy for a thumbnail, when the proxy can make one. */
function thumbnail(src: string, width: number): string {
  return MEDIA.test(src) && !src.includes("?") ? `${src}?width=${width}` : src;
}

/** Covers that no longer load show as an empty square, not a broken icon. */
function hideWhenBroken(img: HTMLImageElement): HTMLImageElement {
  img.addEventListener("error", () => {
    img.style.visibility = "hidden";
  });
  return img;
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
        hideWhenBroken(
          el("img", { src: thumbnail(full, 96), alt: "", loading: "lazy" }),
        ),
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
 * The results table, a page of rows at a time. It grows with the page
 * instead of scrolling inside itself, so there is one scrollbar.
 */
function renderTable(
  result: QueryResult,
  hints: ColumnHint[],
  size: number,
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
  const body = el("tbody");
  table.append(el("thead", {}, head), body);
  wrap.append(table);
  const container = el("div", { class: "db-tablebox" }, wrap);
  const total = result.rows.length;
  const pages = Math.ceil(total / size);
  let page = 0;
  const show = (): void => {
    const from = page * size;
    body.replaceChildren(
      ...result.rows.slice(from, from + size).map((row) => {
        const tr = el("tr");
        result.columns.forEach((_, index) =>
          tr.append(cell(row[index], hints[index])),
        );
        return tr;
      }),
    );
  };
  show();
  if (pages <= 1) return container;
  const button = (glyph: IconName, label: string): HTMLButtonElement =>
    el(
      "button",
      { type: "button", class: "tool-btn", "aria-label": label },
      icon(glyph),
    );
  const first = button("chevrons-left", "First page");
  const prev = button("chevron-left", "Previous page");
  const next = button("chevron-right", "Next page");
  const last = button("chevrons-right", "Last page");
  const where = el("span", { class: "db-page", "aria-live": "polite" });
  const go = (to: number): void => {
    page = Math.min(pages - 1, Math.max(0, to));
    show();
    sync();
    // Back to the first row when the table top has scrolled away.
    if (container.getBoundingClientRect().top < 0)
      container.scrollIntoView({ block: "start" });
  };
  const sync = (): void => {
    const from = page * size;
    where.textContent = `${(from + 1).toLocaleString("en")}–${Math.min(total, from + size).toLocaleString("en")} of ${total.toLocaleString("en")}`;
    first.disabled = prev.disabled = page === 0;
    next.disabled = last.disabled = page === pages - 1;
  };
  first.addEventListener("click", () => go(0));
  prev.addEventListener("click", () => go(page - 1));
  next.addEventListener("click", () => go(page + 1));
  last.addEventListener("click", () => go(pages - 1));
  sync();
  container.append(
    el(
      "nav",
      { class: "db-pager", "aria-label": "Table pages" },
      first,
      prev,
      where,
      next,
      last,
    ),
  );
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
          ? hideWhenBroken(
              el("img", {
                class: "bar-img",
                src: thumbnail(src, 96),
                alt: "",
                width: "32",
                height: "32",
                loading: "lazy",
                decoding: "async",
              }),
            )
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
  const room = labelRoom();
  if (labels === "values") indexes = evenly(rows.length, Math.min(6, room));
  else if (labels === "years") indexes = changes(xText, 4, Math.min(10, room));
  else if (labels === "months") indexes = changes(xText, 7, Math.min(12, room));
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
    // Keep the line inside the plotted values: where it would leave the
    // top or bottom, it stops there instead of running over the text.
    let from = x.min;
    let to = x.max;
    if (slope !== 0) {
      const xAt = (value: number): number => mx + (value - my) / slope;
      from = Math.max(from, Math.min(xAt(y.min), xAt(y.max)));
      to = Math.min(to, Math.max(xAt(y.min), xAt(y.max)));
    }
    if (from < to) {
      plot.append(
        svg("line", {
          x1: px(from),
          y1: py(line(from)),
          x2: px(to),
          y2: py(line(to)),
          class: "db-trend",
          "vector-effect": "non-scaling-stroke",
        }),
      );
    }
    const r = sxy / Math.sqrt(sxx * syy);
    const strength =
      Math.abs(r) < 0.1
        ? "no link"
        : `${Math.abs(r) < 0.3 ? "weak" : Math.abs(r) < 0.6 ? "moderate" : "strong"} ${r > 0 ? "rise" : "fall"}`;
    note += `; trend: ${strength} (r = ${r.toFixed(2)})`;
  }
  const ticks = evenly(5, 5).map((i) => {
    const value = x.min + ((x.max - x.min) * i) / 4;
    return { at: px(value), text: shortNumber(value) };
  });
  const frame = chartFrame(
    plot,
    y,
    ticks,
    `${stage.args[1]} (up) by ${stage.args[0]} (across). ${note}.`,
  );
  frame.querySelector(".db-area")?.append(
    dotCanvas(
      points.map((p) => ({
        x: px(p.x),
        y: py(p.y),
        tip: `${p.label ? `${p.label}: ` : ""}${stage.args[0]} ${p.x}, ${stage.args[1]} ${p.y}`,
      })),
      note,
    ),
  );
  return frame;
}

/**
 * A scatter's dots, drawn on a canvas laid over the plot: a thousand SVG
 * nodes made hovering crawl. Points are on the plot's 0-100 square; the
 * one under the pointer is drawn larger and its text goes in data-tip.
 */
function dotCanvas(
  dots: Array<{ x: number; y: number; tip: string }>,
  label: string,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.className = "db-dots";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  let hover = -1;
  let pending = 0;
  const draw = (): void => {
    pending = 0;
    const { width, height } = canvas.getBoundingClientRect();
    const context = canvas.getContext("2d");
    if (!context || width === 0 || height === 0) return;
    const ratio = devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = getComputedStyle(canvas).color;
    const disc = (index: number, radius: number, alpha: number): void => {
      const point = dots[index];
      if (!point) return;
      context.globalAlpha = alpha;
      context.beginPath();
      context.arc(
        (point.x / 100) * width,
        (point.y / 100) * height,
        radius,
        0,
        Math.PI * 2,
      );
      context.fill();
    };
    for (let index = 0; index < dots.length; index += 1) disc(index, 3.5, 0.6);
    if (hover >= 0) disc(hover, 5.5, 1);
  };
  const redraw = (): void => {
    pending ||= requestAnimationFrame(draw);
  };
  new ResizeObserver(redraw).observe(canvas);
  onThemeChange(redraw);
  canvas.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const mx = event.clientX - box.left;
    const my = event.clientY - box.top;
    // The nearest dot within 8px.
    let nearest = -1;
    let best = 64;
    for (let index = 0; index < dots.length; index += 1) {
      const point = dots[index];
      if (!point) continue;
      const dx = (point.x / 100) * box.width - mx;
      const dy = (point.y / 100) * box.height - my;
      const distance = dx * dx + dy * dy;
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    }
    const tip = dots[nearest]?.tip;
    if (tip) canvas.dataset.tip = tip;
    else delete canvas.dataset.tip;
    if (nearest !== hover) {
      hover = nearest;
      redraw();
    }
  });
  canvas.addEventListener("pointerleave", () => {
    hover = -1;
    delete canvas.dataset.tip;
    redraw();
  });
  return canvas;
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
  const today = new Date(Date.now());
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
  // The strip ends at the last week's days; a month name that starts too
  // near the end to fit is right-aligned to the edge instead.
  const width = cols * pitch - (pitch - size);
  const monthRoom = 20;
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
    const atEnd = c.col * pitch + monthRoom > width;
    if (top && c.col - lastMonthCol >= (atEnd ? 4 : 3)) {
      root.append(
        svg(
          "text",
          atEnd
            ? { x: width, y: 11, "text-anchor": "end", class: "db-cal-label" }
            : { x: c.col * pitch, y: 11, class: "db-cal-label" },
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
    const left = at(Date.UTC(year, 0, 1));
    label.style.left = `${left}%`;
    // Labels at the edges keep inside the axis.
    if (left < 4) label.classList.add("start");
    if (left > 96) label.classList.add("end");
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
  const size = paginate ? Math.max(1, Number(paginate.args[0])) : PAGE;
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
  else if (name === "COLUMNS" && display)
    out.append(renderColumns(capped, display));
  else if (name === "STREAM" && display)
    out.append(renderStream(capped, display));
  else if (name === "RADIAL" && display)
    out.append(renderRadial(capped, display));
  else if (name === "BOX" && display) out.append(renderBox(capped, display));
  else if (name === "TREEMAP" && display)
    out.append(renderTreemap(capped, display));
  else if (name === "BUBBLES" && display)
    out.append(renderBubbles(capped, display));
  else if (name === "WORDS" && display)
    out.append(renderWords(capped, display));
  else if (name === "PROGRESS" && display)
    out.append(renderProgress(capped, display));
  else if (name === "VENN" && display) out.append(renderVenn(capped, display));
  else if (name === "CORRELATE") out.append(renderCorrelate(capped));
  else out.append(renderTable(capped, options.hints, size));
  return out;
}
