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

const realNow = Date.now;
Date.now = () => asOf;
try {
  for (const host of document.querySelectorAll<HTMLElement>("[data-chart]")) {
    const chart = charts[Number(host.dataset.chart)];
    if (!chart) continue;
    const result = { columns: chart.columns, rows: chart.rows, ms: 0 };
    // Axis labels and word clouds are spaced for the tile, not the window.
    setChartWidth(host.clientWidth + 32);
    host.append(
      render(result, chart.stages, {
        hints: columnHints(result, "", [], new Set()),
      }),
    );
  }
} finally {
  Date.now = realNow;
  setChartWidth();
}

// Column names read as words in table and bar headers.
for (const head of document.querySelectorAll(".out th, .out .db-bars .head")) {
  head.textContent = (head.textContent ?? "").replaceAll("_", " ");
}
// Cells wrap in a narrow tile, but short ones (dates, names) stay whole.
for (const cell of document.querySelectorAll<HTMLElement>(".out td")) {
  if ((cell.textContent ?? "").length <= 12) cell.style.whiteSpace = "nowrap";
}

// A fill tile shows as many bars as fit the height its row gives it, or eight
// where tiles stack and nothing sets that height.
const fill = (host: HTMLElement): void => {
  const cells = [...host.querySelectorAll<HTMLElement>(".db-bars > *")].slice(
    3,
  );
  for (const cell of cells) cell.style.display = "";
  const fixed = getComputedStyle(host).contain.includes("size");
  const bottom = host.getBoundingClientRect().bottom + 0.5;
  // Each bar is three cells: label, track and value.
  let shown = 0;
  while (
    shown * 3 < cells.length &&
    (fixed
      ? cells
          .slice(shown * 3, shown * 3 + 3)
          .every((cell) => cell.getBoundingClientRect().bottom <= bottom)
      : shown < 8)
  ) {
    shown += 1;
  }
  for (const cell of cells.slice(shown * 3)) cell.style.display = "none";
};
const filling = new ResizeObserver((entries) => {
  for (const entry of entries) {
    if (entry.target instanceof HTMLElement) fill(entry.target);
  }
});
for (const host of document.querySelectorAll<HTMLElement>(".tile.fill .out")) {
  filling.observe(host);
}

// SVG <title> tooltips come late or not at all in some browsers, so their
// text moves to data-tip and shows at once.
for (const title of document.querySelectorAll(".out svg title")) {
  const text = title.textContent ?? "";
  title.parentElement?.setAttribute("data-tip", text);
  title.parentElement?.setAttribute("aria-label", text);
  title.remove();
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
  const text = node?.getAttribute("data-tip");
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
