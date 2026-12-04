import { didYouMean } from "./suggest";

export interface Problem {
  from: number;
  to: number;
  message: string;
}

export interface Stage {
  name: string;
  args: string[];
  from: number;
  to: number;
}

export interface Pipeline {
  sql: string;
  stages: Stage[];
  problems: Problem[];
}

interface CommandSpec {
  columns: number;
  numbers: number;
  optionalNumbers: number;
  /** Columns that may follow the required ones. */
  optionalColumns?: number;
  /** Words an optional last argument may be, the first being the default. */
  options?: readonly string[];
  renders: boolean;
}

interface CommandInfo extends CommandSpec {
  usage: string;
  info: string;
}

const COMMAND_TABLE = {
  TABLE: {
    columns: 0,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "TABLE()",
    info: "Plain table (the default).",
  },
  BAR: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "BAR(label, value[, image])",
    info: "Horizontal bars, with an optional thumbnail image beside each label.",
  },
  LINE: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    options: ["values", "years", "months", "none"],
    usage: "LINE(x, y[, values|years|months|none])",
    info: "Line chart. The last word picks the labels under it: some x values (the default), each year, each month, or none.",
  },
  SCATTER: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "SCATTER(x, y[, label])",
    info: "One dot per row, with a trend line. Hover a dot for its label.",
  },
  CALENDAR: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    options: ["both", "months", "years", "none"],
    renders: true,
    usage: "CALENDAR(date, value[, both|months|years|none])",
    info: "One cell per day over the whole range, scrolled to today. The last word picks the labels: months above and years below (the default), one of them, or none.",
  },
  HISTOGRAM: {
    columns: 1,
    numbers: 0,
    optionalNumbers: 1,
    renders: true,
    usage: "HISTOGRAM(value[, bins])",
    info: "How the values spread: rows counted into bins (10 by default).",
  },
  PIE: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "PIE(label, value)",
    info: "Donut chart of each label's share of the total.",
  },
  HEATMAP: {
    columns: 3,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "HEATMAP(x, y, value)",
    info: "Grid with x across and y down, darker for bigger values. Weekdays and months keep their order.",
  },
  TIMELINE: {
    columns: 3,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "TIMELINE(label, start, end[, colour])",
    info: "One bar per row from start to end on one time axis. A NULL end means still going. Bars share a colour when the colour column matches.",
  },
  TREE: {
    columns: 3,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 2,
    renders: true,
    usage: "TREE(id, parent, label[, note[, link]])",
    info: "Rows nested under the row their parent column names, in row order. Rows whose parent is NULL or missing are the roots.",
  },
  COLUMNS: {
    columns: 3,
    numbers: 0,
    optionalNumbers: 0,
    options: ["grouped", "stacked", "percent"],
    renders: true,
    usage: "COLUMNS(x, series, value[, grouped|stacked|percent])",
    info: "Upright bars for each x, one per series side by side (the default), stacked on each other, or stacked to 100%.",
  },
  STREAM: {
    columns: 3,
    numbers: 0,
    optionalNumbers: 0,
    options: ["values", "years", "months", "none"],
    renders: true,
    usage: "STREAM(x, series, value[, values|years|months|none])",
    info: "Stream graph: each series a band whose thickness is its value, stacked around a middle line. The last word picks the labels, as in LINE.",
  },
  RADIAL: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "RADIAL(label, value)",
    info: "Bars round a circle in row order, starting at the top. Made for the 24 hours of a day.",
  },
  BOX: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "BOX(group, value)",
    info: "A box plot per group: the box spans the middle half of the values, the line inside is the median, whiskers reach the rest and dots mark outliers.",
  },
  TREEMAP: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "TREEMAP(label, value[, group])",
    info: "Rectangles sized by value. Rows with the same group share a colour and sit together.",
  },
  BUBBLES: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "BUBBLES(label, value[, group])",
    info: "Packed circles, each with an area in proportion to its value. Rows with the same group share a colour.",
  },
  WORDS: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "WORDS(word, weight)",
    info: "Word cloud: bigger words weigh more. The first 80 rows are drawn.",
  },
  PROGRESS: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    optionalColumns: 1,
    renders: true,
    usage: "PROGRESS(label, value[, goal])",
    info: "A progress bar per row: value out of goal (100 when there is no goal column).",
  },
  VENN: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "VENN(set, item)",
    info: "Venn diagram of two or three sets: each row puts an item in a set, and each region counts the items in exactly those sets.",
  },
  CORRELATE: {
    columns: 0,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "CORRELATE()",
    info: "A grid of how every pair of number columns moves together (Pearson r, -1 to 1), each pair over the rows where both have a value. Orange cells are directly proportional, blue ones inversely proportional.",
  },
  GALLERY: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "GALLERY(image, title)",
    info: "Images with captions.",
  },
  MUSCLES: {
    columns: 2,
    numbers: 0,
    optionalNumbers: 0,
    renders: true,
    usage: "MUSCLES(muscle, value)",
    info: "Front and back body heatmap.",
  },
  LIMIT: {
    columns: 0,
    numbers: 1,
    optionalNumbers: 0,
    renders: false,
    usage: "LIMIT(n)",
    info: "Show only the first n rows.",
  },
  WIDTH: {
    columns: 0,
    numbers: 0,
    optionalNumbers: 0,
    options: ["full", "text"],
    renders: false,
    usage: "WIDTH(full|text)",
    info: "full reaches past the text column, text keeps to it. Tables, calendars and timelines are full by default, other charts text.",
  },
  PAGINATE: {
    columns: 0,
    numbers: 1,
    optionalNumbers: 0,
    renders: false,
    usage: "PAGINATE(n)",
    info: "Show n rows per page of the table (25 by default).",
  },
} satisfies Record<string, CommandInfo>;

export const COMMANDS: ReadonlyMap<string, CommandInfo> = new Map(
  Object.entries(COMMAND_TABLE),
);

/** Offsets of every top-level `|>`, skipping strings and comments. */
function pipeOffsets(text: string): number[] {
  const found: number[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === "'" || c === '"' || c === "`") {
      i++;
      while (i < text.length && text[i] !== c) i++;
      i++;
    } else if (c === "-" && next === "-") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end < 0 ? text.length : end + 2;
    } else if (c === "|" && next === ">") {
      found.push(i);
      i += 2;
    } else {
      i++;
    }
  }
  return found;
}

const ARG = /^(?:[A-Za-z_][A-Za-z0-9_]*|"[^"]+"|\d+)$/;

export function parsePipeline(text: string): Pipeline {
  const offsets = pipeOffsets(text);
  const problems: Problem[] = [];
  const stages: Stage[] = [];
  const sql = (offsets.length > 0 ? text.slice(0, offsets[0]) : text)
    .trim()
    .replace(/;\s*$/, "");

  offsets.forEach((start, index) => {
    const end = offsets[index + 1] ?? text.length;
    const raw = text.slice(start + 2, end);
    const body = raw.trim();
    const from = start;
    const to = Math.max(start + 2, start + 2 + raw.trimEnd().length);
    const match = /^([A-Za-z_]+)\s*(?:\(([^)]*)\))?$/.exec(body);
    if (!match) {
      problems.push({
        from,
        to,
        message: "Expected a command like BAR(label, value).",
      });
      return;
    }
    const name = (match[1] ?? "").toUpperCase();
    const spec = COMMANDS.get(name);
    if (!spec) {
      const guess = didYouMean(name, [...COMMANDS.keys()]);
      problems.push({
        from,
        to,
        message: `Unknown command ${name}.${guess ? ` Did you mean ${guess}?` : ""} Commands: ${[...COMMANDS.keys()].join(", ")}.`,
      });
      return;
    }
    const args = (match[2] ?? "")
      .split(",")
      .map((arg) => arg.trim())
      .filter((arg) => arg !== "");
    const stage = { name, args, from, to };
    const columns = spec.columns + (spec.optionalColumns ?? 0);
    const min = spec.columns + spec.numbers;
    const max =
      min +
      (spec.optionalColumns ?? 0) +
      spec.optionalNumbers +
      (spec.options ? 1 : 0);
    if (args.length < min || args.length > max) {
      problems.push({ from, to, message: `Usage: ${spec.usage}.` });
    } else {
      args.forEach((arg, position) => {
        if (!ARG.test(arg)) {
          problems.push({
            from,
            to,
            message: `Bad argument ${arg}. Usage: ${spec.usage}.`,
          });
        } else if (position < columns && position >= spec.columns) {
          if (/^\d+$/.test(arg)) {
            problems.push({
              from,
              to,
              message: `${arg} must be a column name. Usage: ${spec.usage}.`,
            });
          }
        } else if (position >= min && spec.options && !/^\d+$/.test(arg)) {
          if (!spec.options.includes(arg.toLowerCase())) {
            problems.push({
              from,
              to,
              message: `${arg} is not a label choice. Use one of: ${spec.options.join(", ")}.`,
            });
          }
        } else if (position >= spec.columns && !/^\d+$/.test(arg)) {
          problems.push({
            from,
            to,
            message: `${arg} must be a number. Usage: ${spec.usage}.`,
          });
        } else if (position < spec.columns && /^\d+$/.test(arg)) {
          problems.push({
            from,
            to,
            message: `${arg} must be a column name. Usage: ${spec.usage}.`,
          });
        }
      });
    }
    stages.push(stage);
  });

  const renders = stages.filter((stage) => COMMANDS.get(stage.name)?.renders);
  const extra = renders[1];
  if (extra) {
    problems.push({
      from: extra.from,
      to: extra.to,
      message: "Only one display command (TABLE, BAR, LINE, ...) is allowed.",
    });
  }
  return { sql, stages, problems };
}

/** Column arguments of a stage, with their offsets unknown: stage-level problems. */
export function checkStageColumns(stage: Stage, columns: string[]): Problem[] {
  const spec = COMMANDS.get(stage.name);
  if (!spec) return [];
  const lower = columns.map((column) => column.toLowerCase());
  const problems: Problem[] = [];
  for (const arg of stage.args.slice(
    0,
    spec.columns + (spec.optionalColumns ?? 0),
  )) {
    const name = arg.replace(/^"|"$/g, "");
    if (/^\d+$/.test(name) || lower.includes(name.toLowerCase())) continue;
    const guess = didYouMean(name, columns);
    problems.push({
      from: stage.from,
      to: stage.to,
      message: `${stage.name}: the query has no column ${name}.${guess ? ` Did you mean ${guess}?` : ` Columns: ${columns.join(", ")}.`}`,
    });
  }
  return problems;
}
