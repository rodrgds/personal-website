import type { CollectionSlug, Where, WidgetServerProps } from "payload";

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

/** What each source keeps, counted as it stands (data_sources only has a
 * lifetime tally of rows written, which re-syncs inflate). Sources not
 * listed, like the retired OpenPost, are left off. */
interface Total {
  collection: CollectionSlug;
  noun: string;
  where?: Where;
}

const TOTALS = new Map<string, Total>([
  ["bluesky", { collection: "thoughts", noun: "posts" }],
  ["github", { collection: "github_commits", noun: "commits" }],
  [
    "hevy",
    {
      collection: "workouts",
      noun: "workouts",
      where: { deleted_at: { exists: false } },
    },
  ],
  [
    "leetcode",
    {
      collection: "contributions",
      noun: "active days",
      where: { source: { equals: "leetcode" } },
    },
  ],
  ["listenbrainz", { collection: "music_scrobbles", noun: "plays" }],
  ["weather", { collection: "weather_days", noun: "days" }],
  ["wetrakr", { collection: "watch_history", noun: "watched" }],
]);

/** The phone pushes health about every 8 hours, so a day without an upload
 * means it stopped. */
const HEALTH_STALE_MS = 24 * 60 * 60 * 1000;

interface Row {
  id: string;
  label: string;
  href: string;
  ok: boolean;
  status: string;
  error?: string;
  total: string;
  when: string | null | undefined;
}

/** Each sync job (data_sources) and the phone's health uploads: whether the
 * last one worked, when, and how much the site holds. */
export default async function Syncs({ req }: WidgetServerProps) {
  const { payload } = req;
  const now = Date.now();
  const [{ docs: sources }, health, healthDays] = await Promise.all([
    payload.find({ collection: "data_sources", depth: 0, limit: 50 }),
    payload.find({
      collection: "health_days",
      depth: 0,
      limit: 1,
      sort: "-observed_at",
    }),
    payload.count({ collection: "health_days" }),
  ]);

  const synced = await Promise.all(
    sources.flatMap((source) => {
      const total = TOTALS.get(source.id);
      if (!total) return [];
      return [
        payload
          .count({ collection: total.collection, where: total.where })
          .then(({ totalDocs }): Row => {
            const ok = source.status === "healthy";
            return {
              id: source.id,
              label: source.label ?? source.id,
              href: `/admin/collections/data_sources/${source.id}`,
              ok,
              status: source.status ?? "unknown",
              error: source.last_error ?? undefined,
              total: `${count.format(totalDocs)} ${total.noun}`,
              when: source.last_success_at,
            };
          }),
      ];
    }),
  );

  const lastUpload = health.docs[0]?.observed_at;
  const healthOk =
    Boolean(lastUpload) && now - Date.parse(lastUpload ?? "") < HEALTH_STALE_MS;
  const rows: Row[] = [
    ...synced,
    {
      id: "health",
      label: "Health (phone)",
      href: "/admin/collections/health_days",
      ok: healthOk,
      status: "no upload in a day",
      total: `${count.format(healthDays.totalDocs)} days`,
      when: lastUpload,
    },
  ].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="cms-widget">
      <div className="cms-widget__head">
        <h3>Syncs</h3>
        <a href="/admin/collections/sync_runs" className="cms-widget__more">
          Runs
        </a>
      </div>
      <ul className="cms-widget__list">
        {rows.map((row) => (
          <li key={row.id} title={row.error}>
            <span
              className={`cms-dot ${row.ok ? "cms-dot--ok" : "cms-dot--bad"}`}
              aria-label={row.ok ? "healthy" : row.status}
            />
            <a href={row.href}>{row.label}</a>
            {row.ok ? null : (
              <span className="cms-chip cms-chip--bad">{row.status}</span>
            )}
            <span className="cms-widget__muted">{row.total}</span>
            <time dateTime={row.when ?? undefined}>
              {row.ok ? ago(row.when, now) : `worked ${ago(row.when, now)}`}
            </time>
          </li>
        ))}
      </ul>
    </div>
  );
}
