import { el } from "./dom";
import { FUNCTIONS, SQLITE_FUNCTIONS } from "./functions";
import { COMMANDS } from "./pipeline";

// Everything the editor understands, grouped. Clicking an entry types it
// into the editor at the cursor.

const CLAUSES: [string, string][] = [
  [
    "SELECT columns FROM table",
    "Rows of a table or view. * means every column.",
  ],
  ["WHERE condition", "Keep the rows that match."],
  ["GROUP BY column", "One row per value; pair with count(), sum()."],
  ["HAVING condition", "Keep the groups that match."],
  ["ORDER BY column DESC", "Sort; ASC is the default."],
  ["LIMIT n OFFSET m", "Only n rows, skipping m."],
  ["JOIN other ON other.id = t.other_id", "Rows of both tables that match."],
  ["LEFT JOIN other ON ...", "Keep rows with no match, with NULLs."],
  ["WITH name AS (SELECT ...)", "A named query to use below."],
  ["CASE WHEN x THEN a ELSE b END", "Choose a value."],
  ["x BETWEEN a AND b", "Inclusive range."],
  ["x IN ('a', 'b')", "One of a list, or of a subquery."],
  ["x LIKE '%word%'", "Text match; % is any text, _ one character."],
  ["fn() OVER (PARTITION BY a ORDER BY b)", "Window: rank or total per group."],
];

interface Entry {
  usage: string;
  info: string;
}

export function buildSyntax(
  host: HTMLElement,
  insert: (text: string) => void,
): void {
  const group = (title: string, note: string, entries: Entry[]) => {
    const list = el("dl");
    for (const entry of entries) {
      const button = el(
        "button",
        { type: "button", class: "syntax-use", title: "Insert" },
        entry.usage,
      );
      button.addEventListener("click", () => insert(entry.usage));
      list.append(el("dt", {}, button), el("dd", {}, entry.info));
    }
    return el(
      "section",
      { class: "syntax-group" },
      el("h3", {}, title),
      el("p", {}, note),
      list,
    );
  };
  host.replaceChildren(
    group(
      "Charts",
      "End a query with |> and one of these, using its column names.",
      [...COMMANDS.values()].map((spec) => ({
        usage: `|> ${spec.usage}`,
        info: spec.info,
      })),
    ),
    group(
      "Clauses",
      "The parts of a query, in the order they go.",
      CLAUSES.map(([usage, info]) => ({ usage, info })),
    ),
    group("Date helpers", "Added for this database.", [...FUNCTIONS]),
    group(
      "SQLite functions",
      "Built in. Aggregates fold a group into one value.",
      SQLITE_FUNCTIONS.map(([, usage, info]) => ({ usage, info })),
    ),
  );
}
