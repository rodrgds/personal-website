import type { SqlValue } from "sql.js";

import { el, svg } from "./dom";
import { COMMANDS } from "./pipeline";
import type { Stage } from "./pipeline";
import type { QueryResult } from "./database";
import { COLOURS } from "./hints";
import type { Colour } from "./hints";

// Helpers every chart shares: reading cells, numbers, axes and colours.

let boxWidth: number | undefined;

/** The width charts lay out for: the window's, unless setChartWidth says. */
export function viewWidth(): number {
  return boxWidth ?? innerWidth;
}

/**
 * Lay charts out as if the window were `width` wide (for charts drawn into
 * a box narrower than the page, such as a /stats tile), or the window again.
 */
export function setChartWidth(width?: number): void {
  boxWidth = width;
}

/** About one axis label per 80px of plot, so labels never touch. */
export function labelRoom(): number {
  return Math.max(3, Math.floor(Math.min(viewWidth() - 60, 900) / 80));
}

export function columnIndex(result: QueryResult, name: string): number {
  const bare = name.replace(/^"|"$/g, "").toLowerCase();
  return result.columns.findIndex((column) => column.toLowerCase() === bare);
}

export function cellText(value: SqlValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Uint8Array) return `[${value.length} bytes]`;
  return String(value);
}

export function num(value: SqlValue | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
  " ",
);

/** The label choice: the stage's last word if it is one, else the default. */
export function labelChoice(stage: Stage): string {
  const options = COMMANDS.get(stage.name)?.options ?? [];
  const last = stage.args[stage.args.length - 1]?.toLowerCase() ?? "";
  return options.includes(last) ? last : (options[0] ?? "none");
}

export function shortNumber(value: number): string {
  return value.toLocaleString("en", {
    maximumFractionDigits: Math.abs(value) < 10 ? 1 : 0,
  });
}

export interface Tick {
  /** Position across the plot, 0 to 100. */
  at: number;
  text: string;
}

/**
 * A plot with its labels: y max and min on the left, ticks under it and the
 * column names in a caption. The plot is an SVG drawn on a 0-100 square.
 */
export function chartFrame(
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
export function dot(x: number, y: number, kind: string): SVGPathElement {
  return svg("path", {
    d: `M ${x.toFixed(2)} ${y.toFixed(2)} l 0.001 0`,
    class: kind,
    "vector-effect": "non-scaling-stroke",
  });
}

/** Spread up to `count` indexes evenly over `length` rows. */
export function evenly(length: number, count: number): number[] {
  if (length <= count) return [...Array(length).keys()];
  return [...Array(count).keys()].map((i) =>
    Math.round((i * (length - 1)) / (count - 1)),
  );
}

/** Row indexes where the year (4) or month (7) prefix of x changes. */
export function changes(
  values: string[],
  prefix: number,
  most: number,
): number[] {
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

export function monthLabel(value: string, withYear: boolean): string {
  const month = MONTHS[Number(value.slice(5, 7)) - 1] ?? value;
  return withYear ? `${month} ${value.slice(0, 4)}` : month;
}

/**
 * Distinct colours for the categories of one chart, in palette order,
 * so two categories never share one the way hashed hues can.
 */
export function palette(labels: string[]): Map<string, Colour> {
  const unique = [...new Set(labels)];
  return new Map(
    unique.map((label, i) => [
      label,
      COLOURS[i % COLOURS.length] ?? { hue: 215, sat: 1 },
    ]),
  );
}

export const WEEK_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const MONTH_ORDER = MONTHS.map((month) => month.toLowerCase());

/** Categories in their natural order: weekdays, months, numbers, or a-z. */
export function ordered(values: string[]): string[] {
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
