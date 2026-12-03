// The charts that split values by a second column or lay shapes out
// themselves: columns, streams, radial bars, box plots, treemaps, bubbles,
// word clouds, progress bars, Venn diagrams and correlation grids.

import { el, svg } from "./dom";
import {
  MONTH_ORDER,
  WEEK_ORDER,
  cellText,
  chartFrame,
  changes,
  columnIndex,
  evenly,
  labelChoice,
  monthLabel,
  num,
  palette,
  shortNumber,
} from "./chart-kit";
import type { Tick } from "./chart-kit";
import type { QueryResult } from "./database";
import { paint } from "./hints";
import type { Colour } from "./hints";
import type { Stage } from "./pipeline";

const FALLBACK: Colour = { hue: 215, sat: 1 };

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/** Weekdays and months in calendar order, numbers by size, else row order. */
function naturalOrder(values: string[]): string[] {
  const seen = unique(values);
  for (const list of [WEEK_ORDER, MONTH_ORDER]) {
    const rank = (value: string): number =>
      list.indexOf(value.slice(0, 3).toLowerCase());
    if (seen.every((value) => rank(value) >= 0))
      return seen.sort((a, b) => rank(a) - rank(b));
  }
  if (seen.every((value) => value !== "" && Number.isFinite(Number(value))))
    return seen.sort((a, b) => Number(a) - Number(b));
  return seen;
}

/** Coloured chips naming each series. */
function legend(colours: Map<string, Colour>): HTMLElement {
  const list = el("p", { class: "db-groups" });
  for (const [name, colour] of colours) {
    const key = el("span", { class: "chip" }, name);
    paint(key, colour);
    list.append(key, " ");
  }
  return list;
}

function caption(text: string): HTMLElement {
  return el("p", { class: "axis" }, text);
}

function chart(...children: Array<Node | string>): HTMLElement {
  return el("div", { class: "db-chart" }, ...children);
}

/** Labels under a category axis: dates by month or year, else spaced out. */
function categoryTicks(
  xs: string[],
  at: (index: number) => number,
  choice = "values",
): Tick[] {
  if (choice === "none") return [];
  const dates = xs.length > 0 && xs.every((x) => /^\d{4}-\d{2}/.test(x));
  // Long date ranges label years, shorter ones months.
  const byYear =
    choice === "years" || (dates && choice === "values" && xs.length > 40);
  const byMonth = !byYear && dates && (choice === "months" || xs.length > 12);
  // About one label per 80px the plot will have, so they never touch.
  const room = Math.max(3, Math.floor(Math.min(innerWidth - 60, 900) / 80));
  const indexes = byYear
    ? changes(xs, 4, Math.min(10, room))
    : byMonth
      ? changes(xs, 7, Math.min(12, room))
      : evenly(xs.length, Math.min(xs.length, room));
  return indexes.map((index, n) => {
    const text = xs[index] ?? "";
    let label = text;
    if (byYear) label = text.slice(0, 4);
    else if (byMonth)
      label = monthLabel(text, n === 0 || text.slice(5, 7) === "01");
    return { at: at(index), text: label };
  });
}

interface Matrix {
  xs: string[];
  series: string[];
  value: (x: string, s: string) => number;
}

/** Values keyed by x and series, summed when rows repeat a pair. */
function matrix(result: QueryResult, stage: Stage): Matrix {
  const xi = columnIndex(result, stage.args[0] ?? "");
  const si = columnIndex(result, stage.args[1] ?? "");
  const vi = columnIndex(result, stage.args[2] ?? "");
  const cells = new Map<string, number>();
  for (const row of result.rows) {
    const key = `${cellText(row[xi])}\u0000${cellText(row[si])}`;
    cells.set(key, (cells.get(key) ?? 0) + num(row[vi]));
  }
  return {
    xs: unique(result.rows.map((row) => cellText(row[xi]))),
    series: unique(result.rows.map((row) => cellText(row[si]))),
    value: (x, s) => cells.get(`${x}\u0000${s}`) ?? 0,
  };
}

export function renderColumns(result: QueryResult, stage: Stage): HTMLElement {
  const mode = labelChoice(stage);
  const { xs, series, value } = matrix(result, stage);
  const colours = palette(series);
  const totals = xs.map((x) =>
    series.reduce((sum, s) => sum + Math.max(0, value(x, s)), 0),
  );
  const top =
    mode === "percent"
      ? 100
      : mode === "stacked"
        ? Math.max(1, ...totals)
        : Math.max(1, ...xs.flatMap((x) => series.map((s) => value(x, s))));
  const plot = svg("svg", {
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    class: "db-columns",
    role: "img",
  });
  const slot = 100 / Math.max(1, xs.length);
  const gap = xs.length > 40 ? slot * 0.12 : slot * 0.22;
  xs.forEach((x, xIndex) => {
    const total = totals[xIndex] ?? 0;
    let base = 0;
    series.forEach((s, sIndex) => {
      const raw = Math.max(0, value(x, s));
      const shown =
        mode === "percent" ? (total > 0 ? (raw / total) * 100 : 0) : raw;
      const height = (shown / top) * 100;
      let left = xIndex * slot + gap / 2;
      let width = slot - gap;
      let y = 100 - height;
      if (mode === "grouped") {
        width = (slot - gap) / series.length;
        left += sIndex * width;
      } else {
        y = 100 - base - height;
        base += height;
      }
      if (height <= 0) return;
      const bar = svg("rect", {
        x: left.toFixed(3),
        y: y.toFixed(3),
        width: width.toFixed(3),
        height: height.toFixed(3),
        class: "db-fill",
      });
      paint(bar, colours.get(s) ?? FALLBACK);
      const share = mode === "percent" ? ` (${shown.toFixed(0)}%)` : "";
      bar.append(
        svg("title", {}, `${x} · ${s}: ${raw.toLocaleString("en")}${share}`),
      );
      plot.append(bar);
    });
  });
  const ticks = categoryTicks(xs, (index) => (index + 0.5) * slot);
  const how =
    mode === "grouped"
      ? "side by side"
      : mode === "stacked"
        ? "stacked"
        : "as shares of each column";
  return chart(
    legend(colours),
    chartFrame(
      plot,
      { min: 0, max: top },
      ticks,
      `${stage.args[2]} by ${stage.args[0]}, one colour per ${stage.args[1]}, ${how}.`,
    ),
  );
}

/** A smooth path through points, curving between each pair. */
function smooth(points: Array<[number, number]>, move: boolean): string {
  return points
    .map(([x, y], i) => {
      if (i === 0) return `${move ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
      const [px, py] = points[i - 1] ?? [x, y];
      const mid = ((px + x) / 2).toFixed(2);
      return `C ${mid} ${py.toFixed(2)} ${mid} ${y.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

export function renderStream(result: QueryResult, stage: Stage): HTMLElement {
  const { xs, series, value } = matrix(result, stage);
  const sums = new Map(
    series.map((s) => [s, xs.reduce((sum, x) => sum + value(x, s), 0)]),
  );
  // Biggest bands in the middle, smaller ones outside, so it reads as a
  // stream rather than a staircase.
  const order: string[] = [];
  [...series]
    .sort((a, b) => (sums.get(b) ?? 0) - (sums.get(a) ?? 0))
    .forEach((s, i) => (i % 2 === 0 ? order.push(s) : order.unshift(s)));
  const colours = palette(
    [...series].sort((a, b) => (sums.get(b) ?? 0) - (sums.get(a) ?? 0)),
  );
  const totals = xs.map((x) =>
    series.reduce((sum, s) => sum + Math.max(0, value(x, s)), 0),
  );
  const top = Math.max(1, ...totals);
  const at = (index: number): number =>
    xs.length > 1 ? (index / (xs.length - 1)) * 100 : 50;
  const y = (v: number): number => 50 - (v / top) * 48;
  const plot = svg("svg", {
    viewBox: "0 0 100 100",
    preserveAspectRatio: "none",
    class: "db-stream",
    role: "img",
  });
  const floor = totals.map((total) => -total / 2);
  for (const s of order) {
    const lower = xs.map((_, i): [number, number] => [at(i), y(floor[i] ?? 0)]);
    const upper = xs.map((x, i): [number, number] => {
      floor[i] = (floor[i] ?? 0) + Math.max(0, value(x, s));
      return [at(i), y(floor[i] ?? 0)];
    });
    const band = svg("path", {
      d: `${smooth(upper, true)} ${smooth([...lower].reverse(), false)} Z`,
      class: "db-fill db-band",
    });
    paint(band, colours.get(s) ?? FALLBACK);
    let peak = 0;
    xs.forEach((x, i) => {
      if (value(x, s) > value(xs[peak] ?? "", s)) peak = i;
    });
    band.append(
      svg(
        "title",
        {},
        `${s}: ${(sums.get(s) ?? 0).toLocaleString("en")} in all, most in ${xs[peak] ?? ""} (${value(xs[peak] ?? "", s).toLocaleString("en")})`,
      ),
    );
    plot.append(band);
  }
  return chart(
    legend(colours),
    chartFrame(
      plot,
      null,
      categoryTicks(xs, at, labelChoice(stage)),
      `${stage.args[2]} of each ${stage.args[1]} by ${stage.args[0]}: a band's thickness is its value.`,
    ),
  );
}

function polar(radius: number, angle: number): string {
  return `${(radius * Math.sin(angle)).toFixed(3)} ${(-radius * Math.cos(angle)).toFixed(3)}`;
}

export function renderRadial(result: QueryResult, stage: Stage): HTMLElement {
  const li = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const rows = result.rows.map((row) => ({
    label: cellText(row[li]),
    value: Math.max(0, num(row[vi])),
  }));
  const max = Math.max(1, ...rows.map((row) => row.value));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const inner = 13;
  const outer = 40;
  const step = (Math.PI * 2) / Math.max(1, rows.length);
  const pad = Math.min(0.04, step * 0.12);
  const plot = svg("svg", {
    viewBox: "-50 -50 100 100",
    class: "db-radial",
    role: "img",
  });
  for (const share of [0.5, 1]) {
    plot.append(
      svg("circle", {
        r: inner + (outer - inner) * share,
        class: "db-ring",
      }),
    );
  }
  const every = Math.ceil(rows.length / 12);
  rows.forEach((row, i) => {
    const from = i * step + pad;
    const to = (i + 1) * step - pad;
    const radius = inner + (row.value / max) * (outer - inner);
    const wedge = svg("path", {
      d: `M ${polar(inner, from)} L ${polar(radius, from)} A ${radius} ${radius} 0 0 1 ${polar(radius, to)} L ${polar(inner, to)} A ${inner} ${inner} 0 0 0 ${polar(inner, from)} Z`,
      class: "db-wedge",
    });
    wedge.style.opacity = (0.3 + 0.7 * (row.value / max)).toFixed(2);
    wedge.append(
      svg("title", {}, `${row.label}: ${row.value.toLocaleString("en")}`),
    );
    plot.append(wedge);
    if (i % every === 0) {
      const middle = (from + to) / 2;
      const [x, y] = polar(45.5, middle).split(" ");
      plot.append(
        svg(
          "text",
          {
            x: x ?? 0,
            y: y ?? 0,
            "text-anchor": "middle",
            "dominant-baseline": "central",
            class: "db-radial-label",
          },
          row.label,
        ),
      );
    }
  });
  plot.append(
    svg(
      "text",
      {
        x: 0,
        y: 0,
        "text-anchor": "middle",
        "dominant-baseline": "central",
        class: "db-radial-total",
      },
      shortNumber(total),
    ),
  );
  const peak = rows.reduce(
    (best, row) => (row.value > best.value ? row : best),
    rows[0] ?? { label: "", value: 0 },
  );
  return chart(
    plot,
    caption(
      `${stage.args[1]} by ${stage.args[0]}, clockwise from the top. Most at ${peak.label} (${peak.value.toLocaleString("en")}), ${total.toLocaleString("en")} in all.`,
    ),
  );
}

/** Round axis values from at or below min to at or above max. */
function niceTicks(min: number, max: number, count = 5): number[] {
  const raw = (max - min) / Math.max(1, count - 1) || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ??
    10 * power;
  const first = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = first; v < max + step - 1e-9; v += step)
    ticks.push(Number(v.toPrecision(12)));
  return ticks;
}

/** The value a fraction of the way through sorted values. */
function quantile(sorted: number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const lo = sorted[low] ?? 0;
  const hi = sorted[Math.min(sorted.length - 1, low + 1)] ?? lo;
  return lo + (hi - lo) * (at - low);
}

export function renderBox(result: QueryResult, stage: Stage): HTMLElement {
  const gi = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const groups = new Map<string, number[]>();
  for (const row of result.rows) {
    const raw = row[vi];
    if (raw === null || raw === undefined || !Number.isFinite(Number(raw)))
      continue;
    const key = cellText(row[gi]);
    groups.set(key, [...(groups.get(key) ?? []), Number(raw)]);
  }
  const names = naturalOrder(
    result.rows.map((row) => cellText(row[gi])),
  ).filter((name) => groups.has(name));
  const all = [...groups.values()].flat();
  if (all.length === 0)
    return chart(caption(`${stage.args[1]} has no numbers to plot.`));
  const ticks = niceTicks(Math.min(...all), Math.max(...all), 6);
  const min = ticks[0] ?? 0;
  const span = (ticks[ticks.length - 1] ?? 1) - min || 1;
  const at = (v: number): number => ((v - min) / span) * 100;
  const place = (node: HTMLElement, from: number, to: number): void => {
    node.style.left = `${at(from)}%`;
    node.style.width = `${Math.max(0, at(to) - at(from))}%`;
  };
  const list = el("div", { class: "db-boxes" });
  for (const name of names) {
    const sorted = [...(groups.get(name) ?? [])].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const median = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const reach = (q3 - q1) * 1.5;
    const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
    const low = inside[0] ?? q1;
    const high = inside[inside.length - 1] ?? q3;
    const track = el("span", { class: "track" });
    const whisker = el("span", { class: "db-whisker" });
    place(whisker, low, high);
    const box = el("span", {
      class: "db-box",
      "data-tip": `${name}: median ${shortNumber(median)}, middle half ${shortNumber(q1)} to ${shortNumber(q3)}, range ${shortNumber(sorted[0] ?? 0)} to ${shortNumber(sorted[sorted.length - 1] ?? 0)}, ${sorted.length} values`,
    });
    place(box, q1, q3);
    const mid = el("span", { class: "db-median" });
    mid.style.left = `${at(median)}%`;
    track.append(whisker, box, mid);
    for (const outlier of sorted.filter((v) => v < low || v > high)) {
      const point = el("span", {
        class: "db-outlier",
        "data-tip": `${name}: ${shortNumber(outlier)}`,
      });
      point.style.left = `${at(outlier)}%`;
      track.append(point);
    }
    list.append(el("span", { class: "label", title: name }, name), track);
  }
  const axis = el("div", { class: "db-x" });
  ticks.forEach((v, i) => {
    const text =
      Math.abs(span) >= 10_000 ? `${shortNumber(v / 1000)}k` : shortNumber(v);
    const label = el("span", {}, text);
    label.style.left = `${at(v)}%`;
    if (i === 0) label.classList.add("start");
    if (i === ticks.length - 1) label.classList.add("end");
    axis.append(label);
  });
  list.append(el("span"), axis);
  return chart(
    list,
    caption(
      `${stage.args[1]} by ${stage.args[0]}. Boxes span the middle half of the values, the line is the median, dots are outliers.`,
    ),
  );
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Squarified treemap: rectangles for values sorted large to small. */
function squarify(values: number[], area: Box): Box[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  const scale = (area.w * area.h) / total;
  const sizes = values.map((v) => v * scale);
  const out: Box[] = [];
  const rest = { ...area };
  const worst = (row: number[], side: number): number => {
    const sum = row.reduce((a, b) => a + b, 0);
    const big = Math.max(...row);
    const small = Math.min(...row);
    return Math.max(
      (side * side * big) / (sum * sum),
      (sum * sum) / (side * side * small),
    );
  };
  const lay = (row: number[]): void => {
    const sum = row.reduce((a, b) => a + b, 0);
    if (rest.w >= rest.h) {
      const width = sum / rest.h;
      let y = rest.y;
      for (const size of row) {
        const height = size / width;
        out.push({ x: rest.x, y, w: width, h: height });
        y += height;
      }
      rest.x += width;
      rest.w -= width;
    } else {
      const height = sum / rest.w;
      let x = rest.x;
      for (const size of row) {
        const width = size / height;
        out.push({ x, y: rest.y, w: width, h: height });
        x += width;
      }
      rest.y += height;
      rest.h -= height;
    }
  };
  let row: number[] = [];
  let i = 0;
  while (i < sizes.length) {
    const size = sizes[i] ?? 0;
    const side = Math.min(rest.w, rest.h);
    if (row.length === 0 || worst([...row, size], side) <= worst(row, side)) {
      row.push(size);
      i++;
    } else {
      lay(row);
      row = [];
    }
  }
  if (row.length > 0) lay(row);
  return out;
}

const TREE_W = 150;
const TREE_H = 100;

export function renderTreemap(result: QueryResult, stage: Stage): HTMLElement {
  const li = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const gi = stage.args[2] ? columnIndex(result, stage.args[2]) : -1;
  const items = result.rows
    .map((row) => ({
      label: cellText(row[li]),
      value: num(row[vi]),
      group: gi >= 0 ? cellText(row[gi]) : cellText(row[li]),
    }))
    .filter((item) => item.value > 0);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  // Groups first, biggest first, then the items inside each.
  const groupTotals = new Map<string, number>();
  for (const item of items)
    groupTotals.set(
      item.group,
      (groupTotals.get(item.group) ?? 0) + item.value,
    );
  const groups = [...groupTotals.keys()].sort(
    (a, b) => (groupTotals.get(b) ?? 0) - (groupTotals.get(a) ?? 0),
  );
  const colours = palette(groups);
  const map = el("div", { class: "db-treemap", role: "img" });
  const groupBoxes = squarify(
    groups.map((g) => groupTotals.get(g) ?? 0),
    { x: 0, y: 0, w: TREE_W, h: TREE_H },
  );
  groups.forEach((group, index) => {
    const area = groupBoxes[index] ?? { x: 0, y: 0, w: 0, h: 0 };
    const members = items
      .filter((item) => item.group === group)
      .sort((a, b) => b.value - a.value);
    const boxes = squarify(
      members.map((m) => m.value),
      area,
    );
    members.forEach((member, i) => {
      const box = boxes[i] ?? area;
      const share = total > 0 ? (member.value / total) * 100 : 0;
      const tile = el("div", {
        class: "db-tile",
        "data-tip": `${member.label}${gi >= 0 ? ` (${group})` : ""}: ${member.value.toLocaleString("en")}, ${share.toFixed(1)}%`,
      });
      tile.style.left = `${(box.x / TREE_W) * 100}%`;
      tile.style.top = `${(box.y / TREE_H) * 100}%`;
      tile.style.width = `${(box.w / TREE_W) * 100}%`;
      tile.style.height = `${(box.h / TREE_H) * 100}%`;
      paint(tile, colours.get(group) ?? FALLBACK);
      // Names only where they fit.
      if (box.w > 11 && box.h > 7) {
        tile.append(
          el("span", { class: "name" }, member.label),
          el(
            "span",
            { class: "share" },
            `${share.toFixed(share < 10 ? 1 : 0)}%`,
          ),
        );
      }
      map.append(tile);
    });
  });
  return chart(
    gi >= 0 ? legend(colours) : "",
    map,
    caption(
      `${stage.args[1]} by ${stage.args[0]}, each rectangle sized by its share of ${total.toLocaleString("en")}.`,
    ),
  );
}

interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Circles packed round the first, each placed touching two others. */
function pack(radii: number[]): Circle[] {
  const placed: Circle[] = [];
  const gap = 0.6;
  const fits = (c: Circle): boolean =>
    placed.every(
      (p) => Math.hypot(p.x - c.x, p.y - c.y) >= p.r + c.r + gap - 1e-6,
    );
  for (const r of radii) {
    if (placed.length === 0) {
      placed.push({ x: 0, y: 0, r });
      continue;
    }
    const first = placed[0] ?? { x: 0, y: 0, r: 0 };
    if (placed.length === 1) {
      placed.push({ x: first.r + r + gap, y: 0, r });
      continue;
    }
    let best: Circle | null = null;
    let bestDistance = Infinity;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        if (!a || !b) continue;
        const da = a.r + r + gap;
        const db = b.r + r + gap;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d > da + db || d < Math.abs(da - db) || d === 0) continue;
        const along = (da * da - db * db + d * d) / (2 * d);
        const off = Math.sqrt(Math.max(0, da * da - along * along));
        const mx = a.x + (along * (b.x - a.x)) / d;
        const my = a.y + (along * (b.y - a.y)) / d;
        for (const sign of [1, -1]) {
          const c = {
            x: mx + (sign * off * (b.y - a.y)) / d,
            y: my - (sign * off * (b.x - a.x)) / d,
            r,
          };
          const distance = Math.hypot(c.x, c.y);
          if (distance < bestDistance && fits(c)) {
            best = c;
            bestDistance = distance;
          }
        }
      }
    }
    // No gap fits: start a new edge to the right of everything placed.
    placed.push(
      best ?? {
        x: Math.max(...placed.map((p) => p.x + p.r)) + r + gap,
        y: 0,
        r,
      },
    );
  }
  return placed;
}

export function renderBubbles(result: QueryResult, stage: Stage): HTMLElement {
  const li = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const gi = stage.args[2] ? columnIndex(result, stage.args[2]) : -1;
  const items = result.rows
    .map((row) => ({
      label: cellText(row[li]),
      value: num(row[vi]),
      group: gi >= 0 ? cellText(row[gi]) : "",
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 80);
  const circles = pack(items.map((item) => Math.sqrt(item.value)));
  const left = Math.min(...circles.map((c) => c.x - c.r));
  const right = Math.max(...circles.map((c) => c.x + c.r));
  const top = Math.min(...circles.map((c) => c.y - c.r));
  const bottom = Math.max(...circles.map((c) => c.y + c.r));
  const width = right - left || 1;
  const height = bottom - top || 1;
  const plot = svg("svg", {
    viewBox: `${left.toFixed(2)} ${top.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}`,
    class: "db-bubbles",
    role: "img",
  });
  const colours = palette(
    gi >= 0 ? items.map((item) => item.group) : items.map((item) => item.label),
  );
  // Text is sized against the whole picture, so it reads the same at any width.
  const unit = width / 100;
  items.forEach((item, i) => {
    const c = circles[i];
    if (!c) return;
    const group = svg("g", { class: "db-bubble" });
    paint(group, colours.get(gi >= 0 ? item.group : item.label) ?? FALLBACK);
    const circle = svg("circle", {
      cx: c.x.toFixed(2),
      cy: c.y.toFixed(2),
      r: c.r.toFixed(2),
    });
    group.append(circle);
    group.append(
      svg(
        "title",
        {},
        `${item.label}${item.group ? ` (${item.group})` : ""}: ${item.value.toLocaleString("en")}`,
      ),
    );
    const size = Math.min(c.r * 0.42, unit * 3.2);
    const fit = Math.floor((c.r * 1.8) / (size * 0.56));
    if (size >= unit * 1.4 && fit >= 3) {
      const name =
        item.label.length > fit
          ? `${item.label.slice(0, fit - 1)}…`
          : item.label;
      group.append(
        svg(
          "text",
          {
            x: c.x.toFixed(2),
            y: (c.y - size * 0.15).toFixed(2),
            "text-anchor": "middle",
            "font-size": size.toFixed(2),
            class: "db-bubble-name",
          },
          name,
        ),
        svg(
          "text",
          {
            x: c.x.toFixed(2),
            y: (c.y + size * 0.95).toFixed(2),
            "text-anchor": "middle",
            "font-size": (size * 0.8).toFixed(2),
            class: "db-bubble-value",
          },
          shortNumber(item.value),
        ),
      );
    }
    plot.append(group);
  });
  return chart(
    gi >= 0 ? legend(palette(items.map((item) => item.group))) : "",
    plot,
    caption(
      `${items.length} circles, each with an area in proportion to its ${stage.args[1]}.`,
    ),
  );
}

let measurer: CanvasRenderingContext2D | null = null;

function textWidth(text: string, size: number): number {
  measurer ??= document.createElement("canvas").getContext("2d");
  if (!measurer) return text.length * size * 0.6;
  measurer.font = `600 ${size}px system-ui, sans-serif`;
  return measurer.measureText(text).width;
}

export function renderWords(result: QueryResult, stage: Stage): HTMLElement {
  const wi = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const words = result.rows
    .map((row) => ({ text: cellText(row[wi]), weight: num(row[vi]) }))
    .filter((word) => word.text !== "" && word.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 80);
  // Laid out at the width it will show at, so small words stay readable.
  const width = Math.max(300, Math.min(760, innerWidth - 32));
  const height = Math.round(width * (width < 500 ? 0.9 : 0.56));
  const biggest = Math.max(26, Math.min(58, width / 11));
  const lo = Math.sqrt(words[words.length - 1]?.weight ?? 1);
  const hi = Math.sqrt(words[0]?.weight ?? 1);
  const placed: Array<Box & { text: string; size: number; weight: number }> =
    [];
  const overlaps = (box: Box): boolean =>
    placed.some(
      (p) =>
        box.x < p.x + p.w + 3 &&
        box.x + box.w + 3 > p.x &&
        box.y < p.y + p.h + 1 &&
        box.y + box.h + 1 > p.y,
    );
  for (const word of words) {
    const size =
      13 + ((Math.sqrt(word.weight) - lo) / (hi - lo || 1)) * (biggest - 13);
    const w = textWidth(word.text, size);
    const h = size * 0.95;
    for (let t = 0; t < 900; t++) {
      const angle = t * 0.35;
      const radius = t * 0.9;
      const x = width / 2 + radius * Math.cos(angle) * 1.6 - w / 2;
      const y = height / 2 + radius * Math.sin(angle) - h / 2;
      const box = { x, y, w, h };
      if (x < 0 || y < 0 || x + w > width || y + h > height) continue;
      if (!overlaps(box)) {
        placed.push({ ...box, text: word.text, size, weight: word.weight });
        break;
      }
    }
  }
  const plot = svg("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "db-words",
    role: "img",
  });
  placed.forEach((word, i) => {
    const text = svg(
      "text",
      {
        x: (word.x + word.w / 2).toFixed(1),
        y: (word.y + word.h / 2).toFixed(1),
        "text-anchor": "middle",
        "dominant-baseline": "central",
        "font-size": word.size.toFixed(1),
        class: "db-word",
      },
      word.text,
    );
    paint(text, palette(placed.map((p) => p.text)).get(word.text) ?? FALLBACK);
    if (i === 0) text.classList.add("is-top");
    text.append(
      svg("title", {}, `${word.text}: ${word.weight.toLocaleString("en")}`),
    );
    plot.append(text);
  });
  return chart(
    plot,
    caption(
      `${placed.length} words, sized by ${stage.args[1]}. Most: ${words[0]?.text ?? "-"} (${(words[0]?.weight ?? 0).toLocaleString("en")}).`,
    ),
  );
}

export function renderProgress(result: QueryResult, stage: Stage): HTMLElement {
  const li = columnIndex(result, stage.args[0] ?? "");
  const vi = columnIndex(result, stage.args[1] ?? "");
  const gi = stage.args[2] ? columnIndex(result, stage.args[2]) : -1;
  const list = el("div", { class: "db-progress" });
  for (const row of result.rows) {
    const label = cellText(row[li]);
    const value = num(row[vi]);
    const goal = gi >= 0 ? num(row[gi]) : 100;
    const share = goal > 0 ? (value / goal) * 100 : 0;
    const fill = el("span", { class: "fill" });
    fill.style.width = `${Math.min(100, Math.max(0, share))}%`;
    if (share >= 100) fill.classList.add("done");
    const amount =
      gi >= 0
        ? `${shortNumber(value)} of ${shortNumber(goal)} · ${share.toFixed(0)}%`
        : `${share.toFixed(share < 10 ? 1 : 0)}%`;
    list.append(
      el(
        "div",
        { class: "db-meter", "data-tip": `${label}: ${amount}` },
        el(
          "span",
          { class: "top" },
          el("span", {}, label),
          el("span", { class: "num" }, amount),
        ),
        el("span", { class: "bar" }, fill),
      ),
    );
  }
  return chart(list);
}

interface VennLayout {
  view: string;
  centres: Array<[number, number]>;
  names: Array<[number, number, string]>;
  regions: Map<number, [number, number]>;
}

const VENN_RADIUS = 70;

const VENN2: VennLayout = {
  view: "0 0 400 180",
  centres: [
    [165, 95],
    [235, 95],
  ],
  names: [
    [92, 30, "end"],
    [308, 30, "start"],
  ],
  regions: new Map([
    [1, [128, 95]],
    [2, [272, 95]],
    [3, [200, 95]],
  ]),
};

const VENN3: VennLayout = {
  view: "0 0 400 250",
  centres: [
    [165, 95],
    [235, 95],
    [200, 155],
  ],
  names: [
    [92, 30, "end"],
    [308, 30, "start"],
    [200, 244, "middle"],
  ],
  regions: new Map([
    [1, [135, 75]],
    [2, [265, 75]],
    [4, [200, 195]],
    [3, [200, 62]],
    [5, [155, 140]],
    [6, [245, 140]],
    [7, [200, 115]],
  ]),
};

export function renderVenn(result: QueryResult, stage: Stage): HTMLElement {
  const si = columnIndex(result, stage.args[0] ?? "");
  const ii = columnIndex(result, stage.args[1] ?? "");
  const all = unique(result.rows.map((row) => cellText(row[si])));
  const sets = all.slice(0, 3);
  const membership = new Map<string, number>();
  for (const row of result.rows) {
    const index = sets.indexOf(cellText(row[si]));
    if (index < 0) continue;
    const item = cellText(row[ii]);
    membership.set(item, (membership.get(item) ?? 0) | (1 << index));
  }
  const counts = new Map<number, number>();
  for (const mask of membership.values())
    counts.set(mask, (counts.get(mask) ?? 0) + 1);
  if (sets.length < 2) {
    return chart(caption("A Venn diagram needs rows in at least two sets."));
  }
  const layout = sets.length === 2 ? VENN2 : VENN3;
  const colours = palette(sets);
  const plot = svg("svg", {
    viewBox: layout.view,
    class: "db-venn",
    role: "img",
  });
  sets.forEach((set, i) => {
    const [cx, cy] = layout.centres[i] ?? [0, 0];
    const size = [...membership.values()].filter((m) => m & (1 << i)).length;
    const circle = svg("circle", {
      cx,
      cy,
      r: VENN_RADIUS,
      class: "db-venn-set",
    });
    paint(circle, colours.get(set) ?? FALLBACK);
    circle.append(svg("title", {}, `${set}: ${size.toLocaleString("en")}`));
    plot.append(circle);
    const [nx, ny, anchor] = layout.names[i] ?? [0, 0, "middle"];
    const name = svg(
      "text",
      { x: nx, y: ny, "text-anchor": anchor, class: "db-venn-name" },
      `${set} (${size.toLocaleString("en")})`,
    );
    paint(name, colours.get(set) ?? FALLBACK);
    plot.append(name);
  });
  for (const [mask, [x, y]] of layout.regions) {
    const count = counts.get(mask) ?? 0;
    const inSets = sets.filter((_, i) => mask & (1 << i));
    const label = svg(
      "text",
      {
        x,
        y,
        "text-anchor": "middle",
        "dominant-baseline": "central",
        class: count === 0 ? "db-venn-count is-zero" : "db-venn-count",
      },
      count.toLocaleString("en"),
    );
    label.append(
      svg(
        "title",
        {},
        `${count.toLocaleString("en")} only in ${inSets.join(" and ")}`,
      ),
    );
    plot.append(label);
  }
  const everywhere = counts.get((1 << sets.length) - 1) ?? 0;
  const dropped = all.length > 3 ? ` Only the first three sets are drawn.` : "";
  return chart(
    plot,
    caption(
      `${membership.size.toLocaleString("en")} ${stage.args[1]} values in ${sets.length} sets; ${everywhere.toLocaleString("en")} in all of them. Each number counts the values in exactly that overlap.${dropped}`,
    ),
  );
}

/** Fewer rows than this per pair and r is left blank. */
const MIN_PAIRS = 10;

/** Pearson's r over the rows where both columns hold a number. */
function pearson(xs: Array<number | null>, ys: Array<number | null>) {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  xs.forEach((x, index) => {
    const y = ys[index];
    if (x === null || y === null || y === undefined) return;
    n += 1;
    sx += x;
    sy += y;
    sxx += x * x;
    syy += y * y;
    sxy += x * y;
  });
  const spread = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  return {
    n,
    r: n >= MIN_PAIRS && spread > 0 ? (n * sxy - sx * sy) / spread : null,
  };
}

export function renderCorrelate(result: QueryResult): HTMLElement {
  // Number columns: most of their values are numbers.
  const columns = result.columns
    .map((name, index) => {
      const values = result.rows.map((row) => {
        const text = cellText(row[index]);
        const value = Number(text);
        return text !== "" && Number.isFinite(value) ? value : null;
      });
      const filled = result.rows.filter(
        (row) => row[index] !== null && row[index] !== undefined,
      ).length;
      const numbers = values.filter((value) => value !== null).length;
      return { name, values, numeric: numbers > 0 && numbers >= filled * 0.8 };
    })
    .filter((column) => column.numeric);
  if (columns.length < 2)
    return chart(caption("CORRELATE needs at least two number columns."));

  const pairs: Array<{ a: string; b: string; r: number; n: number }> = [];
  const narrow = window.innerWidth < 600 && columns.length > 5;
  const grid = el("div", { class: "db-corr" });
  // Cells shrink to fit a phone but stop growing at a readable size.
  grid.style.gridTemplateColumns = `auto repeat(${columns.length}, minmax(0, 3rem))`;
  grid.append(el("span"));
  for (const column of columns)
    grid.append(el("span", { class: "db-corr-x" }, column.name));
  columns.forEach((row, i) => {
    grid.append(el("span", { class: "db-corr-y" }, row.name));
    columns.forEach((column, j) => {
      if (i === j) {
        grid.append(el("span", { class: "db-corr-cell self" }));
        return;
      }
      const { r, n } = pearson(row.values, column.values);
      const shown = r === null ? "" : r.toFixed(2).replace(/^(-?)0\./, "$1.");
      const cell = el(
        "span",
        {
          class: "db-corr-cell",
          "data-tip":
            r === null
              ? `${row.name} and ${column.name}: too few rows together (${n})`
              : `${row.name} and ${column.name}: r = ${r.toFixed(2)} over ${n.toLocaleString("en")} rows`,
        },
        narrow ? "" : shown,
      );
      if (r !== null) {
        cell.style.setProperty("--h", r >= 0 ? "28" : "215");
        cell.style.setProperty("--v", Math.abs(r).toFixed(3));
        if (i < j) pairs.push({ a: row.name, b: column.name, r, n });
      }
      grid.append(cell);
    });
  });
  const strongest = pairs
    .sort((left, right) => Math.abs(right.r) - Math.abs(left.r))
    .slice(0, 3)
    .map((pair) => `${pair.a} and ${pair.b} (${pair.r.toFixed(2)})`);
  return chart(
    grid,
    caption(
      `Orange: the two rise together. Blue: one falls as the other rises. r runs from -1 to 1, over the rows where both have a value (blank below ${MIN_PAIRS}).${
        strongest.length > 0 ? ` Strongest: ${strongest.join(", ")}.` : ""
      }`,
    ),
  );
}
