import type { WidgetServerProps } from "payload";

/** "5 min ago", "3 h ago", "2 d ago" from now. */
function ago(iso: string | null | undefined, now: number): string {
  if (!iso) return "never";
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

const count = new Intl.NumberFormat("en-GB");

/** Each sync job (data_sources): whether its last run worked, and when. */
export default async function Syncs({ req }: WidgetServerProps) {
  const { docs } = await req.payload.find({
    collection: "data_sources",
    depth: 0,
    limit: 50,
    sort: "label",
  });
  const now = Date.now();

  return (
    <div className="cms-widget">
      <div className="cms-widget__head">
        <h3>Syncs</h3>
        <a href="/admin/collections/sync_runs" className="cms-widget__more">
          Runs
        </a>
      </div>
      <ul className="cms-widget__list">
        {docs.map((source) => {
          const ok = source.status === "healthy";
          return (
            <li key={source.id} title={source.last_error ?? undefined}>
              <span
                className={`cms-dot ${ok ? "cms-dot--ok" : "cms-dot--bad"}`}
                aria-label={source.status ?? "unknown"}
              />
              <a href={`/admin/collections/data_sources/${source.id}`}>
                {source.label ?? source.id}
              </a>
              {ok ? null : (
                <span className="cms-chip cms-chip--bad">
                  {source.status ?? "unknown"}
                </span>
              )}
              <span className="cms-widget__muted">
                {count.format(source.records_synced ?? 0)} rows
              </span>
              <time dateTime={source.last_success_at ?? undefined}>
                {ok
                  ? ago(source.last_success_at, now)
                  : `worked ${ago(source.last_success_at, now)}`}
              </time>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
