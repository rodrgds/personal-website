// SQL coloured as HTML for pages that show the query they ran. The classes
// match the /db editor's colours (see QueryBlock.astro).

const TOKEN =
  /(--[^\n]*)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|(\|>)|([A-Za-z_]\w*)(?=\s*\()|([A-Za-z_]\w*)|([\s\S])/g;

const KEYWORDS = new Set(
  `select from where group by having order limit offset as and or not in is null
  like glob between case when then else end join left inner cross on using with
  recursive union all distinct asc desc exists cast true false over partition`
    .split(/\s+/)
    .filter(Boolean),
);

function escape(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const span = (kind: string, text: string): string =>
  `<span class="sql-${kind}">${escape(text)}</span>`;

export function highlightSql(sql: string): string {
  return sql.replace(
    TOKEN,
    (match, comment, string, number, pipe, call, word) => {
      if (comment) return span("comment", match);
      if (string) return span("string", match);
      if (number) return span("number", match);
      if (pipe) return span("keyword", match);
      if (call)
        return KEYWORDS.has(call.toLowerCase())
          ? span("keyword", match)
          : span("function", match);
      if (word && KEYWORDS.has(word.toLowerCase()))
        return span("keyword", match);
      return escape(match);
    },
  );
}
