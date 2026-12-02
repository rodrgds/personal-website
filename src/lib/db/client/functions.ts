// SQL helpers the /db page adds to SQLite (registered in database.ts).
// No browser APIs here: the server reads this list for /api/db-query.

export const FUNCTIONS = [
  {
    name: "month",
    usage: "month(d)",
    info: "'YYYY-MM' of a date or timestamp.",
  },
  { name: "year", usage: "year(d)", info: "'YYYY' of a date or timestamp." },
  { name: "week", usage: "week(d)", info: "ISO week, 'YYYY-Www'." },
  {
    name: "days_ago",
    usage: "days_ago(n)",
    info: "'YYYY-MM-DD' of today minus n days.",
  },
  { name: "weekday", usage: "weekday(d)", info: "'Mon' to 'Sun'." },
];
