// Small pictures of each display command, shown beside the examples so the
// list says what each one draws. Drawn on a 16 by 16 grid in currentColor.

import { svg } from "./dom";

type Mark = [keyof SVGElementTagNameMap, Record<string, string | number>];

const FILL = { fill: "currentColor", stroke: "none" };

const ICON_TABLE = {
  TABLE: [
    ["rect", { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }],
    ["path", { d: "M2 6.5h12M6.5 6.5V13" }],
  ],
  BAR: [["path", { d: "M2.5 4h11M2.5 8h7.5M2.5 12h4", "stroke-width": 2.4 }]],
  LINE: [["path", { d: "M2 12.5 6 8l3 2.5L14 4" }]],
  SCATTER: [
    ["circle", { cx: 4, cy: 11.5, r: 1.3, ...FILL }],
    ["circle", { cx: 6.5, cy: 8, r: 1.3, ...FILL }],
    ["circle", { cx: 9.5, cy: 9.5, r: 1.3, ...FILL }],
    ["circle", { cx: 11, cy: 5.5, r: 1.3, ...FILL }],
    ["circle", { cx: 13.5, cy: 3.5, r: 1.3, ...FILL }],
  ],
  CALENDAR: [
    ["rect", { x: 2, y: 3, width: 12, height: 11, rx: 1.5 }],
    ["path", { d: "M2 6.5h12M5.5 1.5v3M10.5 1.5v3" }],
    ["circle", { cx: 5.5, cy: 9.5, r: 0.9, ...FILL }],
    ["circle", { cx: 8, cy: 9.5, r: 0.9, ...FILL }],
    ["circle", { cx: 10.5, cy: 11.5, r: 0.9, ...FILL }],
  ],
  HISTOGRAM: [
    ["path", { d: "M2 14h12" }],
    ["rect", { x: 2.5, y: 9, width: 2.6, height: 5, ...FILL }],
    ["rect", { x: 5.3, y: 4, width: 2.6, height: 10, ...FILL }],
    ["rect", { x: 8.1, y: 6, width: 2.6, height: 8, ...FILL }],
    ["rect", { x: 10.9, y: 10.5, width: 2.6, height: 3.5, ...FILL }],
  ],
  PIE: [
    ["circle", { cx: 8, cy: 8, r: 6 }],
    ["path", { d: "M8 2v6l4.6 3.8" }],
  ],
  HEATMAP: [0, 1, 2].flatMap((row): Mark[] =>
    [0, 1, 2].map((col): Mark => [
      "rect",
      {
        x: 2 + col * 4.2,
        y: 2 + row * 4.2,
        width: 3.4,
        height: 3.4,
        rx: 0.6,
        ...FILL,
        opacity:
          [0.35, 1, 0.6, 0.8, 0.25, 1, 0.5, 0.7, 0.3][row * 3 + col] ?? 1,
      },
    ]),
  ),
  TIMELINE: [["path", { d: "M2 4h6M5 8h7M9 12h5", "stroke-width": 2.4 }]],
  TREE: [
    ["path", { d: "M4 3v9.5M4 7.5h5M4 12.5h5" }],
    ["circle", { cx: 4, cy: 3, r: 1.3, ...FILL }],
    ["circle", { cx: 11, cy: 7.5, r: 1.6 }],
    ["circle", { cx: 11, cy: 12.5, r: 1.6 }],
  ],
  GALLERY: [
    ["rect", { x: 2, y: 3, width: 5, height: 10, rx: 1 }],
    ["rect", { x: 9, y: 3, width: 5, height: 10, rx: 1 }],
  ],
  MUSCLES: [
    ["circle", { cx: 8, cy: 3.2, r: 1.7 }],
    ["path", { d: "M3.5 7 8 6l4.5 1M8 6v4.5M8 10.5 5.5 14.5M8 10.5l2.5 4" }],
  ],
  COLUMNS: [
    ["path", { d: "M2 14h12" }],
    [
      "path",
      { d: "M3.5 13V8M6 13V5.5M9.5 13V9.5M12 13V4", "stroke-width": 2.2 },
    ],
  ],
  STREAM: [
    [
      "path",
      {
        d: "M1.5 8c3-3 4 1 6.5-1s3.5-3 6.5-1v4c-3-1-4 1-6.5 2S4.5 10 1.5 10Z",
        ...FILL,
        opacity: 0.55,
      },
    ],
    [
      "path",
      { d: "M1.5 8.6c3-1.4 4 1 6.5 0s3.5-1.6 6.5-.5", "stroke-width": 1.2 },
    ],
  ],
  RADIAL: [
    ["circle", { cx: 8, cy: 8, r: 2 }],
    [
      "path",
      {
        d: "M8 6V1.5M10 8h3.5M8 10v3M6 8H2.5M9.5 6.5l2.8-2.8M6.5 9.5l-2 2",
        "stroke-width": 1.8,
      },
    ],
  ],
  BOX: [
    ["path", { d: "M2 8h3M11 8h3M2 6v4M14 6v4" }],
    ["rect", { x: 5, y: 4.5, width: 6, height: 7, rx: 0.8 }],
    ["path", { d: "M8 4.5v7" }],
  ],
  TREEMAP: [
    ["rect", { x: 2, y: 2, width: 12, height: 12, rx: 1.2 }],
    ["path", { d: "M8 2v12M8 8.5h6M11 8.5V14" }],
  ],
  BUBBLES: [
    ["circle", { cx: 6, cy: 9.5, r: 4 }],
    ["circle", { cx: 12, cy: 5, r: 2.5 }],
    ["circle", { cx: 12.3, cy: 12, r: 1.8 }],
  ],
  WORDS: [
    ["path", { d: "M2 5.5h5M9 5.5h5", "stroke-width": 2.6 }],
    ["path", { d: "M3 9.5h7M11.5 9.5H14", "stroke-width": 1.8 }],
    ["path", { d: "M2 13h3.5M7 13h5", "stroke-width": 1.2 }],
  ],
  PROGRESS: [
    ["rect", { x: 1.5, y: 4, width: 13, height: 3, rx: 1.5 }],
    ["rect", { x: 1.5, y: 4, width: 9, height: 3, rx: 1.5, ...FILL }],
    ["rect", { x: 1.5, y: 10, width: 13, height: 3, rx: 1.5 }],
    ["rect", { x: 1.5, y: 10, width: 5, height: 3, rx: 1.5, ...FILL }],
  ],
  CORRELATE: [0, 1, 2].flatMap((row): Mark[] =>
    [0, 1, 2].map((col): Mark => [
      "rect",
      {
        x: 2 + col * 4.2,
        y: 2 + row * 4.2,
        width: 3.4,
        height: 3.4,
        rx: 0.6,
        // The diagonal is an empty box, as in the chart.
        fill: row === col ? "none" : "currentColor",
        stroke: row === col ? "currentColor" : "none",
        opacity: row === col ? 1 : ([0.9, 0.3, 0.5][(row + col) % 3] ?? 1),
      },
    ]),
  ),
  VENN: [
    ["circle", { cx: 6, cy: 8, r: 4.3 }],
    ["circle", { cx: 10, cy: 8, r: 4.3 }],
  ],
} satisfies Record<string, Mark[]>;

const ICONS: ReadonlyMap<string, Mark[]> = new Map(Object.entries(ICON_TABLE));

/** The picture for a display command; a table when there is none. */
export function chartIcon(name: string): SVGSVGElement {
  const icon = svg("svg", {
    viewBox: "0 0 16 16",
    class: "preset-icon",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.5,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  });
  for (const [tag, attrs] of ICONS.get(name) ?? ICON_TABLE.TABLE)
    icon.append(svg(tag, attrs));
  return icon;
}
