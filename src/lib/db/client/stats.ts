// Draws the /stats charts from the rows the page carries in #stats-data.
import type { StatChart } from "../../stats";
import { setChartWidth } from "./chart-kit";
import { el } from "./dom";
import { columnHints } from "./hints";
import { render } from "./render";

const source = document.getElementById("stats-data");
// SAFETY: the page writes this JSON from StatChart[] (src/pages/stats.astro).
const charts = JSON.parse(source?.textContent ?? "[]") as StatChart[];
// Calendars and timelines end where the data does (the end of last week),
// not today.
const asOf = Number(source?.dataset.asOf) || Date.now();

// Column names and ids (upper_back) read as words in headers, legends, axis
// labels, and tips as they show. Titles in table cells, bars and posters are
// left as they are. Cells wrap in a narrow tile, but short ones (dates, names) stay whole.
const words = (text: string): string => text.replaceAll("_", " ");
const tidy = (host: HTMLElement): void => {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    if (
      text.includes("_") &&
      !node.parentElement?.closest("td, figcaption, .db-bars > :not(.head)")
    ) {
      node.nodeValue = words(text);
    }
  }
  for (const cell of host.querySelectorAll<HTMLElement>("td")) {
    if ((cell.textContent ?? "").length <= 12) cell.style.whiteSpace = "nowrap";
  }
};

// A fill tile shows as many rows as fit the height its row gives it, or its
// usual number where tiles stack and nothing sets that height.
const rowsOf = (host: HTMLElement): HTMLElement[][] => {
  const bars = host.querySelector(".db-bars");
  if (!bars) {
    return [...host.querySelectorAll<HTMLElement>("tbody tr")].map((row) => [
      row,
    ]);
  }
  // A bar list is a grid of three cells a bar, after three header cells.
  const cells = [...bars.querySelectorAll<HTMLElement>(":scope > *")].slice(3);
  return cells.flatMap((_, index) =>
    index % 3 === 0 ? [cells.slice(index, index + 3)] : [],
  );
};
const fill = (host: HTMLElement): void => {
  const rows = rowsOf(host);
  for (const cell of rows.flat()) cell.style.display = "";
  const fixed = getComputedStyle(host).contain.includes("size");
  const bottom = host.getBoundingClientRect().bottom + 0.5;
  const usual = host.querySelector(".db-bars") ? 8 : 7;
  let shown = 0;
  while (
    shown < rows.length &&
    (fixed
      ? (rows[shown] ?? []).every(
          (cell) => cell.getBoundingClientRect().bottom <= bottom,
        )
      : shown < usual)
  ) {
    shown += 1;
  }
  for (const cell of rows.slice(shown).flat()) cell.style.display = "none";
};
const filling = new ResizeObserver((entries) => {
  for (const entry of entries) {
    if (entry.target instanceof HTMLElement) fill(entry.target);
  }
});

// SVG <title> tooltips come late or not at all in some browsers, so their
// text moves to data-tip and shows at once. The chart's own role="img" label
// names it; the thousands of cells inside carry no label of their own.
// A calendar day says only its date: the page has its shade, not its number.
// One formatter for every day: toLocaleDateString builds a new one each
// call, which for a calendar's thousands of days took 0.75s on a phone.
const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const dayName = (text: string): string =>
  DAY.format(new Date(`${text.slice(0, 10)}T00:00:00Z`));
const tips = (host: HTMLElement): void => {
  for (const title of host.querySelectorAll("svg title")) {
    const text = title.closest(".db-calendar")
      ? dayName(title.textContent ?? "")
      : (title.textContent ?? "");
    title.parentElement?.setAttribute("data-tip", text);
    title.remove();
  }
};

// Draw one chart. Date.now is fixed while it runs, so the chart sees the
// week the data ends.
const draw = (host: HTMLElement, width: number): void => {
  const chart = charts[Number(host.dataset.chart)];
  if (!chart) return;
  const result = { columns: chart.columns, rows: chart.rows, ms: 0 };
  const realNow = Date.now;
  Date.now = () => asOf;
  try {
    // Axis labels and word clouds are spaced for the tile, not the window.
    setChartWidth(width + 32);
    host.append(
      render(result, chart.stages, {
        hints: columnHints(result, "", [], new Set()),
      }),
    );
  } finally {
    Date.now = realNow;
    setChartWidth();
  }
  tips(host);
  tidy(host);
  // The page hides chart captions, but a calendar's shade key is worth
  // keeping, so it moves to a line of its own under the days.
  const key = host.querySelector(".db-cal ~ .axis .db-legend");
  if (key)
    host.querySelector(".db-cal")?.after(el("p", { class: "cal-key" }, key));
  if (host.closest(".tile.fill")) filling.observe(host);
};

const yieldToMain = (): Promise<void> =>
  "scheduler" in globalThis && "yield" in scheduler
    ? scheduler.yield()
    : new Promise((resolve) => setTimeout(resolve, 0));

// Charts draw as they come near: those on screen first, the rest when the
// page scrolls within a screen of them, so opening the page draws a handful
// rather than all of them. A queue draws a few at a time and hands the main
// thread back whenever a slice has run for 12 ms, so no task grows long.
// Tiles keep their space meanwhile (see the skeleton rules), so nothing
// shifts as they fill in.
const queue: { host: HTMLElement; width: number }[] = [];
let draining = false;
const drain = async (): Promise<void> => {
  if (draining) return;
  draining = true;
  let sliceStart = performance.now();
  for (let next = queue.shift(); next; next = queue.shift()) {
    draw(next.host, next.width);
    if (performance.now() - sliceStart > 12) {
      await yieldToMain();
      sliceStart = performance.now();
    }
  }
  draining = false;
};
const near = new IntersectionObserver(
  (entries) => {
    // Widths are read here, before any drawing, in one layout pass.
    const coming = entries
      .filter((entry) => entry.isIntersecting)
      .map((entry) => ({
        host: entry.target,
        top: entry.boundingClientRect.top,
      }))
      .flatMap(({ host, top }) =>
        host instanceof HTMLElement
          ? [{ host, top, width: host.clientWidth }]
          : [],
      )
      .sort((a, b) => a.top - b.top);
    for (const { host, width } of coming) {
      near.unobserve(host);
      queue.push({ host, width });
    }
    void drain();
  },
  { rootMargin: "100% 0px" },
);
for (const host of document.querySelectorAll<HTMLElement>("[data-chart]")) {
  near.observe(host);
}

const tip = el("div", { class: "db-tip", role: "tooltip" });
tip.hidden = true;
document.body.append(tip);
// One tooltip update a frame, however fast the pointer moves.
let last: PointerEvent | undefined;
let frame = 0;
const place = (): void => {
  frame = 0;
  const event = last;
  if (!event) return;
  const node =
    event.target instanceof Element ? event.target.closest("[data-tip]") : null;
  // Canvas charts set their tip on hover, after tidy has run.
  const text = words(node?.getAttribute("data-tip") ?? "");
  if (!text) {
    tip.hidden = true;
    return;
  }
  if (tip.textContent !== text) tip.textContent = text;
  tip.hidden = false;
  const x = Math.min(event.clientX + 14, innerWidth - tip.offsetWidth - 8);
  const y =
    event.clientY + 18 + tip.offsetHeight > innerHeight
      ? event.clientY - tip.offsetHeight - 10
      : event.clientY + 18;
  tip.style.translate = `${x}px ${y}px`;
};
document.addEventListener("pointermove", (event) => {
  last = event;
  frame ||= requestAnimationFrame(place);
});
