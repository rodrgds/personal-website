// Trusted course source only. Text rows may contain inline math markup.
// One spoken passage per visible state, starting before the first click.
export function s(title: string, blocks: string[], notes: string[]) {
  return { title, blocks, notes, exercise: false, pause: false };
}
export function q(...args: Parameters<typeof s>) {
  return { ...s(...args), exercise: true };
}
export function pausa(...args: Parameters<typeof s>) {
  return { ...q(...args), pause: true };
}
type Alternatives = [string, string, string] | [string, string, string, string];

// Keep the options in place. The slide's SVG overlays draw the answer at
// the same step as the corresponding paragraph of the speaker's script.
export function opcoes(
  options: Alternatives,
  answer: "A" | "B" | "C" | "D",
  step: number,
) {
  const items = options.map((option, i) => {
    const letter = "ABCD"[i];
    const mark = (type: string, color: string) =>
      letter === answer
        ? ` data-mark="${type}" data-mark-color="${color}" data-mark-at="${step}"`
        : "";
    return `<li><span class="rc-letter"${mark("circle", "orange")}>${letter}</span> <span${mark("highlight", "yellow")}>${option}</span></li>`;
  });
  return `<ol class="rc-options">${items.join("")}</ol>`;
}

export function escolha(
  title: string,
  prompt: string,
  options: [string, string, string, string],
  answer: "A" | "B" | "C" | "D",
  working: string,
  notes: [string, string, string],
) {
  return pausa(
    title,
    [row(prompt), opcoes(options, answer, 2), row(working, 1)],
    notes,
  );
}
export type Lesson = ReturnType<typeof s>;
type Step = string | number;

const reveal = (step: Step) => (step ? ` data-show="${step}"` : "");
export const row = (html: string, step: Step = 0) =>
  `<div class="rc-row"${reveal(step)}>${html}</div>`;
export const eq = (html: string, step: Step = 0) =>
  `<div class="rc-eq"${reveal(step)}>${html}</div>`;

export function table(rows: string[][], steps: Step[] = []) {
  const body = rows.map((cells, i) => {
    const tag = i ? "td" : "th";
    return `<tr${reveal(steps[i] ?? 0)}>${cells.map((cell) => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
  });
  return `<table class="rc-table">${body.join("")}</table>`;
}

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const paint = (color: string) => `var(--rc-${color},var(--c-${color}))`;
export const fig = (height: number, alt: string, ...parts: string[]) =>
  `<svg role="img" aria-label="${escape(alt)}" class="rc-fig" viewBox="0 0 1680 ${height}" width="1680" height="${height}">${parts.join("")}</svg>`;
export const at = (step: Step, ...parts: string[]) =>
  `<g${reveal(step)}>${parts.join("")}</g>`;
export const txt = (
  x: number,
  y: number,
  text: string,
  color = "ink",
  size = 46,
  anchor = "middle",
) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="central" font-size="${size}" fill="${paint(color)}">${escape(text)}</text>`;
export const path = (d: string, color = "ink", width = 5) =>
  `<path d="${d}" fill="none" stroke="${paint(color)}" stroke-width="${width}" stroke-linejoin="round"/>`;
export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = "ink",
  width = 5,
  dashed = false,
) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${paint(color)}" stroke-width="${width}"${dashed ? ' stroke-dasharray="14 12"' : ""}/>`;
export const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  color = "blue",
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" stroke="${paint(color)}" fill="${paint(color)}" fill-opacity="0.13" stroke-width="4"/>`;
export const dot = (x: number, y: number, r: number, color = "blue") =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(color)}"/>`;
export function arrow(
  x: number,
  y: number,
  endX: number,
  endY: number,
  color = "ink",
  width = 5,
) {
  const angle = (Math.atan2(endY - y, endX - x) * 180) / Math.PI;
  const length = Math.hypot(endX - x, endY - y);
  const tip = Math.min(4 * width, length / 2);
  return `<g transform="translate(${x} ${y}) rotate(${angle})">${line(0, 0, length - tip / 2, 0, color, width)}<path fill="${paint(color)}" d="M${length} 0 l-${tip} ${tip * 0.58} v-${tip * 1.16} Z"/></g>`;
}
