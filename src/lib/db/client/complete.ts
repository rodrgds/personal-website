import type {
  Completion,
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";

import { FUNCTIONS } from "./database";
import type { TableInfo } from "./database";
import { COMMANDS } from "./pipeline";

// Completion for the /db editor. It reads the query up to the cursor and
// offers only what can come next there: tables after FROM and JOIN, columns
// of the tables the query uses, functions, and the keywords that fit the
// clause. Only read-only SELECT queries run, so nothing else is offered.

export interface CompletionOptions {
  tables: TableInfo[];
  /** Result columns of a query, or [] when it does not compile. */
  columnsOf: (sql: string) => string[];
  /** Result columns of the whole query, for `|>` commands. */
  resultColumns: () => string[];
}

interface Token {
  text: string;
  upper: string;
  kind: "word" | "ident" | "string" | "number" | "punct" | "comment" | "space";
  from: number;
  to: number;
  open: boolean;
}

const TOKEN =
  /\s+|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:[^']|'')*'?|"(?:[^"]|"")*"?|`[^`]*`?|\[[^\]]*\]?|\d+(?:\.\d*)?(?:e[-+]?\d+)?|[A-Za-z_]\w*|\|>|\|\||<>|<=|>=|!=|==|<<|>>|[\s\S]/giy;

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN.exec(text))) {
    const raw = match[0];
    const first = raw[0] ?? "";
    let kind: Token["kind"] = "punct";
    let open = false;
    if (/\s/.test(first)) kind = "space";
    else if (raw.startsWith("--")) {
      kind = "comment";
      open = true;
    } else if (raw.startsWith("/*")) {
      kind = "comment";
      open = !raw.endsWith("*/") || raw.length < 4;
    } else if (first === "'") {
      kind = "string";
      open = raw.length < 2 || !raw.endsWith("'");
    } else if (first === '"' || first === "`" || first === "[") {
      kind = "ident";
    } else if (/\d/.test(first)) kind = "number";
    else if (/[A-Za-z_]/.test(first)) kind = "word";
    tokens.push({
      text: raw,
      upper: raw.toUpperCase(),
      kind,
      from: match.index,
      to: match.index + raw.length,
      open,
    });
  }
  return tokens;
}

function significant(tokens: Token[]): Token[] {
  return tokens.filter(
    (token) => token.kind !== "space" && token.kind !== "comment",
  );
}

const KEYWORDS = new Set([
  "ALL",
  "AND",
  "AS",
  "ASC",
  "BETWEEN",
  "BINARY",
  "BY",
  "CASE",
  "CAST",
  "COLLATE",
  "CROSS",
  "CURRENT_DATE",
  "CURRENT_TIME",
  "CURRENT_TIMESTAMP",
  "DESC",
  "DISTINCT",
  "ELSE",
  "END",
  "EXCEPT",
  "EXISTS",
  "FALSE",
  "FIRST",
  "FROM",
  "GLOB",
  "GROUP",
  "HAVING",
  "IN",
  "INNER",
  "INTERSECT",
  "IS",
  "JOIN",
  "LAST",
  "LEFT",
  "LIKE",
  "LIMIT",
  "MATERIALIZED",
  "NATURAL",
  "NOCASE",
  "NOT",
  "NULL",
  "NULLS",
  "OFFSET",
  "ON",
  "OR",
  "ORDER",
  "OUTER",
  "OVER",
  "PARTITION",
  "RECURSIVE",
  "REGEXP",
  "RTRIM",
  "SELECT",
  "THEN",
  "TRUE",
  "UNION",
  "USING",
  "VALUES",
  "WHEN",
  "WHERE",
  "WINDOW",
  "WITH",
]);

/** Keywords that end an operand, like a value does. */
const VALUE_KEYWORDS = new Set([
  "NULL",
  "TRUE",
  "FALSE",
  "END",
  "ASC",
  "DESC",
  "FIRST",
  "LAST",
  "CURRENT_DATE",
  "CURRENT_TIME",
  "CURRENT_TIMESTAMP",
  "NOCASE",
  "BINARY",
  "RTRIM",
]);

const AGGREGATES = new Set([
  "avg",
  "count",
  "group_concat",
  "max",
  "min",
  "string_agg",
  "sum",
  "total",
]);

const WINDOW_ONLY = new Set([
  "row_number",
  "rank",
  "dense_rank",
  "percent_rank",
  "cume_dist",
  "ntile",
  "lag",
  "lead",
  "first_value",
  "last_value",
  "nth_value",
]);

/** SQLite's built-in functions that are useful on this database. */
const SQLITE_FUNCTIONS: [string, string, string][] = [
  ["count", "count(x) or count(*)", "Number of rows, or of non-null x."],
  ["sum", "sum(x)", "Sum of x."],
  ["total", "total(x)", "Sum of x as a real, 0.0 for no rows."],
  ["avg", "avg(x)", "Average of x."],
  ["min", "min(x, ...)", "Smallest value (aggregate with one argument)."],
  ["max", "max(x, ...)", "Largest value (aggregate with one argument)."],
  ["group_concat", "group_concat(x, sep)", "Values joined into one string."],
  ["abs", "abs(x)", "Absolute value."],
  ["round", "round(x, digits)", "x rounded to digits places."],
  ["coalesce", "coalesce(x, y, ...)", "The first non-null argument."],
  ["ifnull", "ifnull(x, y)", "x, or y when x is null."],
  ["nullif", "nullif(x, y)", "Null when x = y, else x."],
  ["iif", "iif(cond, then, else)", "then when cond is true, else else."],
  ["length", "length(x)", "Characters in a string."],
  ["lower", "lower(x)", "Lower case."],
  ["upper", "upper(x)", "Upper case."],
  ["trim", "trim(x)", "x without surrounding spaces."],
  ["substr", "substr(x, start, length)", "Part of a string, from 1."],
  ["instr", "instr(x, y)", "Position of y in x, 0 if absent."],
  ["replace", "replace(x, from, to)", "Every from in x replaced by to."],
  ["concat", "concat(x, ...)", "Arguments joined, nulls skipped."],
  ["printf", "printf(format, ...)", "Formatted string, as in C."],
  ["typeof", "typeof(x)", "'null', 'integer', 'real', 'text' or 'blob'."],
  ["random", "random()", "A random integer."],
  ["date", "date(d, modifiers...)", "'YYYY-MM-DD'; date('now') is today."],
  ["time", "time(d, modifiers...)", "'HH:MM:SS'."],
  ["datetime", "datetime(d, modifiers...)", "'YYYY-MM-DD HH:MM:SS'."],
  ["strftime", "strftime(format, d)", "Date formatted with % codes."],
  ["julianday", "julianday(d)", "Days since 4714 BC; subtract for gaps."],
  ["unixepoch", "unixepoch(d)", "Seconds since 1970."],
  ["json_extract", "json_extract(json, path)", "Value at a path, like '$.a'."],
  ["json_array_length", "json_array_length(json)", "Items in a JSON array."],
  ["row_number", "row_number() OVER (...)", "Row's number in its window."],
  ["rank", "rank() OVER (...)", "Rank with gaps for ties."],
  ["dense_rank", "dense_rank() OVER (...)", "Rank without gaps."],
  ["lag", "lag(x, n) OVER (...)", "x from n rows before."],
  ["lead", "lead(x, n) OVER (...)", "x from n rows after."],
  ["first_value", "first_value(x) OVER (...)", "x in the window's first row."],
  ["last_value", "last_value(x) OVER (...)", "x in the window's last row."],
];

const TABLE_FUNCTIONS: Completion[] = [
  {
    label: "json_each",
    type: "function",
    detail: "json_each(json)",
    info: "One row per item of a JSON array: key, value, type.",
    apply: "json_each(",
  },
];

const FUNCTION_OPTIONS: Completion[] = [
  ...FUNCTIONS.map((fn): Completion => ({
    label: fn.name,
    type: "function",
    detail: fn.usage,
    info: fn.info,
    apply: `${fn.name}(`,
  })),
  ...SQLITE_FUNCTIONS.map(([name, usage, info]): Completion => ({
    label: name,
    type: "function",
    detail: usage,
    info,
    apply: `${name}(`,
  })),
];

function keywords(...labels: string[]): Completion[] {
  return labels.map((label) => ({
    label,
    type: "keyword",
    apply: label === "END" ? label : `${label} `,
  }));
}

const OPERATORS = ["AND", "OR", "IS", "NOT", "IN", "LIKE", "GLOB", "BETWEEN"];
const COMPOUND = ["UNION", "UNION ALL", "INTERSECT", "EXCEPT"];
const JOINS = ["JOIN", "LEFT JOIN", "INNER JOIN", "CROSS JOIN"];
const CASE_WORDS = ["WHEN", "THEN", "ELSE", "END"];

interface Source {
  name: string;
  /** Index of the `(` around its FROM, -1 at the top level. */
  group: number;
  alias: string | null;
  columns: Completion[];
}

interface QuerySources {
  sources: Source[];
  ctes: Map<string, Completion[]>;
}

interface Frame {
  clause: string | null;
  fn: string | null;
  cases: number;
  /** The clause was entered by OFFSET rather than LIMIT. */
  offset: boolean;
}

function columnCompletions(table: TableInfo): Completion[] {
  return table.columns.map((column) => ({
    label: column.name,
    type: "property",
    detail: `${column.type.toLowerCase()} · ${table.name}`,
    info: column.description || undefined,
  }));
}

function plainColumns(names: string[], from: string): Completion[] {
  return names.map((name) => ({ label: name, type: "property", detail: from }));
}

/** Index of the `)` matching the `(` at `open`, or the last token. */
function closing(tokens: Token[], open: number): number {
  let depth = 0;
  for (let index = open; index < tokens.length; index++) {
    const text = tokens[index]?.text;
    if (text === "(") depth++;
    else if (text === ")" && --depth === 0) return index;
  }
  return tokens.length - 1;
}

/** The table, column or alias name a token spells, if it is one. */
function nameOf(token: Token | undefined): string | null {
  if (token === undefined) return null;
  if (token.kind === "ident") return token.text.slice(1, -1);
  if (token.kind === "word" && !KEYWORDS.has(token.upper)) return token.text;
  return null;
}

function isName(token: Token | undefined): boolean {
  return nameOf(token) !== null;
}

/** Tables, views, CTEs and subqueries the query reads from. */
/** For each token, the index of the `(` it sits in, -1 at the top level. */
function groupsOf(tokens: Token[]): number[] {
  const open: number[] = [];
  return tokens.map((token, index) => {
    if (token.text === ")") open.pop();
    const group = open.at(-1) ?? -1;
    if (token.text === "(") open.push(index);
    return group;
  });
}

function findSources(
  sql: string,
  tokens: Token[],
  tables: Map<string, TableInfo>,
  columnsOf: (sql: string) => string[],
): QuerySources {
  const ctes = new Map<string, Completion[]>();
  const sources: Source[] = [];

  const first = tokens[0];
  if (first?.upper === "WITH") {
    let index = tokens[1]?.upper === "RECURSIVE" ? 2 : 1;
    for (
      let name = nameOf(tokens[index]);
      name !== null;
      name = nameOf(tokens[index])
    ) {
      index++;
      if (tokens[index]?.text === "(") index = closing(tokens, index) + 1;
      if (tokens[index]?.upper !== "AS") break;
      index++;
      if (tokens[index]?.upper === "NOT") index++;
      if (tokens[index]?.upper === "MATERIALIZED") index++;
      if (tokens[index]?.text !== "(") break;
      const end = closing(tokens, index);
      const body = sql.slice(first.from, tokens[end]?.to ?? sql.length);
      ctes.set(
        name.toLowerCase(),
        plainColumns(columnsOf(`${body} SELECT * FROM "${name}"`), name),
      );
      index = end + 1;
      if (tokens[index]?.text !== ",") break;
      index++;
    }
  }

  const groups = groupsOf(tokens);
  for (let index = 0; index < tokens.length; index++) {
    const upper = tokens[index]?.upper;
    if (upper !== "FROM" && upper !== "JOIN") continue;
    const group = groups[index] ?? -1;
    let at = index + 1;
    for (;;) {
      const token = tokens[at];
      let source: Source | null = null;
      if (token?.text === "(") {
        const end = closing(tokens, at);
        const inner = sql.slice(token.to, tokens[end]?.from ?? sql.length);
        source = {
          name: "subquery",
          group,
          alias: null,
          columns: plainColumns(columnsOf(inner), "subquery"),
        };
        at = end + 1;
      } else if (nameOf(token) !== null) {
        const name = nameOf(token) ?? "";
        const table = tables.get(name.toLowerCase());
        const cte = ctes.get(name.toLowerCase());
        if (tokens[at + 1]?.text === "(") {
          at = closing(tokens, at + 1) + 1;
          source = {
            name,
            group,
            alias: null,
            columns: plainColumns(
              [
                "key",
                "value",
                "type",
                "atom",
                "id",
                "parent",
                "fullkey",
                "path",
              ],
              name,
            ),
          };
        } else {
          at++;
          source = {
            name,
            group,
            alias: null,
            columns: table ? columnCompletions(table) : (cte ?? []),
          };
        }
      }
      if (!source) break;
      if (tokens[at]?.upper === "AS") at++;
      const alias = nameOf(tokens[at]);
      if (alias !== null) {
        source.alias = alias;
        at++;
      }
      sources.push(source);
      if (tokens[at]?.text !== ",") break;
      at++;
    }
  }
  return { sources, ctes };
}

function unique(options: Completion[]): Completion[] {
  const seen = new Set<string>();
  return options.filter((option) => {
    const key = `${option.type}:${option.label}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function sqlCompletion(
  options: CompletionOptions,
): (context: CompletionContext) => CompletionResult | null {
  const tables = new Map(
    options.tables
      .filter((table) => !table.name.startsWith("_"))
      .map((table) => [table.name.toLowerCase(), table]),
  );
  const tableOptions: Completion[] = [...tables.values()].map((table) => ({
    label: table.name,
    type: table.type === "view" ? "class" : "type",
    detail: table.type,
    info: table.description || undefined,
  }));
  const allColumns = unique(
    [...tables.values()].flatMap((table) => columnCompletions(table)),
  );
  const commands: Completion[] = [...COMMANDS].map(([name, spec]) => ({
    label: name,
    type: "keyword",
    detail: spec.usage,
    info: spec.info,
    apply: `${name}(`,
  }));
  const cache = new Map<string, string[]>();
  const columnsOf = (sql: string): string[] => {
    const known = cache.get(sql);
    if (known) return known;
    if (cache.size > 50) cache.clear();
    const columns = options.columnsOf(sql);
    cache.set(sql, columns);
    return columns;
  };

  return (context) => {
    const word = context.matchBefore(/\w*/);
    if (!word) return null;
    const doc = context.state.doc.toString();
    const before = doc.slice(0, word.from);
    const afterDot = before.endsWith(".");
    if (word.from === word.to && !context.explicit && !afterDot) return null;
    // Plain prefix matching: CodeMirror's fuzzy filter let `ra` match
    // json_extract. Without `validFor`, each keystroke asks again.
    const typed = word.text.toLowerCase();
    const result = (list: Completion[]): CompletionResult | null => {
      const options = list.filter((option) =>
        option.label.toLowerCase().startsWith(typed),
      );
      return options.length === 0
        ? null
        : {
            from: word.from,
            options,
            filter: false,
            getMatch: () => [0, typed.length],
          };
    };

    const raw = tokenize(before);
    const last = raw.at(-1);
    if (
      last &&
      last.open &&
      (last.kind === "string" || last.kind === "comment")
    )
      return null;

    // After `|>`: pipeline commands, then the query's result columns.
    const pipe = raw.findIndex((token) => token.text === "|>");
    if (pipe >= 0) {
      const lastPipe = raw.findLastIndex((token) => token.text === "|>");
      const inside = raw
        .slice(lastPipe + 1)
        .some((token) => token.text === "(");
      if (!inside) return result(commands);
      return result(
        options
          .resultColumns()
          .map((name) => ({ label: name, type: "property" })),
      );
    }

    const pipeAfter = doc.indexOf("|>", word.to);
    const sql = pipeAfter >= 0 ? doc.slice(0, pipeAfter) : doc;
    const sqlTokens = significant(tokenize(sql));
    const found = findSources(sql, sqlTokens, tables, columnsOf);
    const ctes = found.ctes;
    // Only the query the cursor is in, and those around it, are in scope.
    const chain = new Set([-1]);
    const open: number[] = [];
    for (const [index, token] of sqlTokens.entries()) {
      if (token.from >= word.from) break;
      if (token.text === "(") open.push(index);
      else if (token.text === ")") open.pop();
    }
    for (const index of open) chain.add(index);
    const sources = found.sources.filter((source) => chain.has(source.group));

    const tokens = significant(raw);
    const stack: Frame[] = [
      { clause: null, fn: null, cases: 0, offset: false },
    ];
    let prev: Token | undefined;
    let prev2: Token | undefined;
    let closedFn: string | null = null;
    for (const token of tokens) {
      const frame = stack.at(-1) ?? stack[0];
      if (!frame) break;
      if (token.text === "(") {
        stack.push({
          clause: null,
          fn:
            prev && (prev.kind === "word" || prev.kind === "ident")
              ? prev.upper
              : null,
          cases: 0,
          offset: false,
        });
      } else if (token.text === ")") {
        closedFn = frame.fn;
        if (stack.length > 1) stack.pop();
      } else if (token.kind === "word") {
        switch (token.upper) {
          case "SELECT":
          case "FROM":
          case "JOIN":
          case "ON":
          case "USING":
          case "WHERE":
          case "HAVING":
          case "WITH":
          case "WINDOW":
          case "VALUES":
            frame.clause = token.upper;
            break;
          case "LIMIT":
          case "OFFSET":
            frame.clause = "LIMIT";
            frame.offset = token.upper === "OFFSET";
            break;
          case "UNION":
          case "INTERSECT":
          case "EXCEPT":
            frame.clause = "COMPOUND";
            break;
          case "BY":
            if (
              prev?.upper === "GROUP" ||
              prev?.upper === "ORDER" ||
              prev?.upper === "PARTITION"
            )
              frame.clause = prev.upper;
            break;
          case "CASE":
            frame.cases++;
            break;
          case "END":
            if (frame.cases > 0) frame.cases--;
            break;
        }
      }
      if (token.text !== ")") closedFn = null;
      prev2 = prev;
      prev = token;
    }
    const frame = stack.at(-1) ?? {
      clause: null,
      fn: null,
      cases: 0,
      offset: false,
    };

    // `name.` reads the columns of that table or alias.
    if (afterDot) {
      const qualifier = nameOf(prev2)?.toLowerCase() ?? null;
      if (!qualifier) return null;
      const source = sources.find(
        (candidate) =>
          candidate.alias?.toLowerCase() === qualifier ||
          candidate.name.toLowerCase() === qualifier,
      );
      const table = tables.get(qualifier);
      return result(
        source?.columns ??
          (table ? columnCompletions(table) : (ctes.get(qualifier) ?? [])),
      );
    }

    const inScope = unique(sources.flatMap((source) => source.columns));
    const columns = inScope.length > 0 ? inScope : allColumns;
    // Aggregates belong in SELECT, HAVING and ORDER BY; window functions
    // in SELECT and ORDER BY.
    const outer =
      [...stack].reverse().find((candidate) => candidate.clause !== null)
        ?.clause ?? null;
    const aggregatesFit =
      outer === "SELECT" || outer === "HAVING" || outer === "ORDER";
    const windowsFit = outer === "SELECT" || outer === "ORDER";
    const functions = FUNCTION_OPTIONS.filter(
      (option) =>
        (aggregatesFit || !AGGREGATES.has(option.label)) &&
        (windowsFit || !WINDOW_ONLY.has(option.label)),
    );
    const expression = (...extra: string[]): Completion[] => [
      ...columns,
      ...functions,
      ...keywords(
        "CASE",
        "CAST",
        "NOT",
        "EXISTS",
        "NULL",
        "TRUE",
        "FALSE",
        ...extra,
      ),
    ];
    const caseWords = frame.cases > 0 ? CASE_WORDS : [];

    // The start of the query or of a subquery.
    if (!prev) return result(keywords("SELECT", "WITH"));
    if (prev.text === "(") {
      if (
        frame.fn === "FROM" ||
        frame.fn === "JOIN" ||
        frame.fn === "AS" ||
        frame.fn === "EXISTS"
      )
        return result(keywords("SELECT"));
      if (frame.fn === "OVER")
        return result(keywords("PARTITION BY", "ORDER BY"));
      if (frame.fn === null || frame.fn === "IN")
        return result(expression("SELECT"));
      const fn = frame.fn.toLowerCase();
      if (
        WINDOW_ONLY.has(fn) &&
        fn !== "lag" &&
        fn !== "lead" &&
        fn !== "ntile" &&
        !fn.endsWith("_value")
      )
        return null;
      return result(AGGREGATES.has(fn) ? expression("DISTINCT") : expression());
    }

    switch (prev.upper) {
      case "GROUP":
      case "ORDER":
      case "PARTITION":
        return result(keywords("BY"));
      case "LEFT":
        return result(keywords("JOIN", "OUTER JOIN"));
      case "OUTER":
      case "INNER":
      case "CROSS":
      case "NATURAL":
        return result(keywords("JOIN"));
      case "UNION":
        return result(keywords("ALL", "SELECT"));
      case "INTERSECT":
      case "EXCEPT":
        return result(keywords("SELECT"));
      case "NULLS":
        return result(keywords("FIRST", "LAST"));
      case "COLLATE":
        return result(keywords("NOCASE", "BINARY", "RTRIM"));
      case "IS":
        return result(keywords("NOT", "NULL", "TRUE", "FALSE"));
      case "NOT":
        return result([
          ...expression(),
          ...keywords("IN", "LIKE", "GLOB", "BETWEEN"),
        ]);
      case "CASE":
        return result([...expression(), ...keywords("WHEN")]);
      case "SELECT":
        return result(expression("DISTINCT"));
      case "AS":
        return frame.fn === "CAST"
          ? result(keywords("TEXT", "INTEGER", "REAL", "NUMERIC", "BLOB"))
          : null;
      case "ALL":
        if (prev2?.upper === "UNION") return result(keywords("SELECT"));
        break;
      case "WITH":
      case "RECURSIVE":
      case "WINDOW":
      case "OVER":
      case "USING":
      case "LIMIT":
      case "OFFSET":
      case "VALUES":
        return null;
    }

    const isValue =
      prev.kind === "string" ||
      prev.kind === "number" ||
      prev.text === ")" ||
      isName(prev) ||
      (prev.kind === "word" && VALUE_KEYWORDS.has(prev.upper)) ||
      (prev.text === "*" &&
        (!prev2 ||
          prev2.upper === "SELECT" ||
          prev2.text === "," ||
          prev2.text === "." ||
          prev2.text === "("));

    if (!isValue) {
      // After FROM, JOIN or a comma in FROM: a table.
      if (
        (frame.clause === "FROM" || frame.clause === "JOIN") &&
        (prev.upper === "FROM" || prev.upper === "JOIN" || prev.text === ",")
      ) {
        const cteOptions: Completion[] = [...ctes.keys()].map((name) => ({
          label: name,
          type: "class",
          detail: "with",
        }));
        return result([...tableOptions, ...cteOptions, ...TABLE_FUNCTIONS]);
      }
      if (frame.clause === "WITH" || frame.clause === "LIMIT") return null;
      return result(expression(...caseWords));
    }

    // After a value: what may follow it in this clause.
    const aliased =
      prev2?.upper === "AS" ||
      (isName(prev) &&
        prev2 !== undefined &&
        (isName(prev2) ||
          prev2.kind === "string" ||
          prev2.kind === "number" ||
          prev2.text === ")"));
    const operators = aliased ? [] : OPERATORS;
    const over =
      prev.text === ")" &&
      closedFn !== null &&
      (AGGREGATES.has(closedFn.toLowerCase()) ||
        WINDOW_ONLY.has(closedFn.toLowerCase()))
        ? ["OVER"]
        : [];
    if (closedFn !== null && WINDOW_ONLY.has(closedFn.toLowerCase()))
      return result(keywords("OVER"));
    if (frame.cases > 0) return result(keywords(...operators, ...CASE_WORDS));
    const ending = ["GROUP BY", "ORDER BY", "LIMIT", ...COMPOUND];
    switch (frame.clause) {
      case "SELECT":
        return result(
          keywords(
            ...(aliased ? [] : ["AS", ...operators, ...over]),
            ...caseWords,
            "FROM",
            "ORDER BY",
            "LIMIT",
            ...COMPOUND,
          ),
        );
      case "FROM":
      case "JOIN": {
        const afterTable =
          prev2?.upper === "FROM" ||
          prev2?.upper === "JOIN" ||
          prev2?.text === ",";
        return result(
          keywords(
            ...(afterTable ? ["AS"] : []),
            ...(frame.clause === "JOIN" ? ["ON", "USING"] : []),
            ...JOINS,
            "WHERE",
            ...ending,
          ),
        );
      }
      case "ON":
        return result(keywords(...operators, ...JOINS, "WHERE", ...ending));
      case "WHERE":
        return result(keywords(...operators, ...over, ...caseWords, ...ending));
      case "GROUP":
        return result(
          keywords(...operators, "HAVING", "ORDER BY", "LIMIT", ...COMPOUND),
        );
      case "HAVING":
        return result(
          keywords(
            ...operators,
            ...over,
            ...caseWords,
            "ORDER BY",
            "LIMIT",
            ...COMPOUND,
          ),
        );
      case "ORDER": {
        const directed = prev.upper === "ASC" || prev.upper === "DESC";
        const inWindow = frame.fn === "OVER";
        return result(
          keywords(
            ...(directed ? [] : ["ASC", "DESC", "COLLATE"]),
            "NULLS FIRST",
            "NULLS LAST",
            ...(inWindow ? [] : ["LIMIT"]),
          ),
        );
      }
      case "PARTITION":
        return result(keywords("ORDER BY"));
      case "LIMIT":
        return frame.offset ? null : result(keywords("OFFSET"));
      case "WITH":
        return prev.text === ")"
          ? result(keywords("SELECT"))
          : result(keywords("AS"));
      case "VALUES":
      case "COMPOUND":
      case "USING":
        return null;
      default:
        return result(
          keywords(
            ...operators,
            ...over,
            ...caseWords,
            ...(frame.fn === "CAST" ? ["AS"] : []),
          ),
        );
    }
  };
}
