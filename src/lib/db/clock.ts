// The clock /db queries run on. The public database leaves out the last
// DELAY_DAYS of synced data, so /db sets "now" back to the database's as_of:
// SQLite's 'now', days_ago() and the charts then agree with the data.
// Without a call to setClock (the server), it is the real clock.

const realNow = Date.now.bind(Date);
let shift = 0;

/** Run queries as if it were `asOf` (an ISO timestamp), ticking on from there. */
export function setClock(asOf: string | null): void {
  const time = asOf ? Date.parse(asOf) : Number.NaN;
  shift = Number.isFinite(time) ? realNow() - time : 0;
}

/** Milliseconds since the epoch on the query clock. */
export function clockNow(): number {
  return realNow() - shift;
}

/** Run `work` with Date.now on the query clock, which sql.js reads for 'now'. */
export function onClock<T>(work: () => T): T {
  if (shift === 0) return work();
  const previous = Date.now;
  Date.now = clockNow;
  try {
    return work();
  } finally {
    Date.now = previous;
  }
}
