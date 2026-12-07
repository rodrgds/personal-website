import type { CollectionSlug, WidgetServerProps } from "payload";

const COUNTS: [CollectionSlug, string][] = [
  ["posts", "Posts"],
  ["cv-entries", "CV entries"],
  ["uses", "Uses"],
  ["faves", "Faves"],
  ["media", "Files"],
];

/** Lists with a `hidden` switch: what is left off the site. */
const HIDEABLE: ["cv-entries" | "faves" | "uses", string][] = [
  ["cv-entries", "CV"],
  ["faves", "faves"],
  ["uses", "uses"],
];

/** How much there is, and what is kept off the site. */
export default async function Status({ req }: WidgetServerProps) {
  const { payload } = req;
  const [counts, hidden] = await Promise.all([
    Promise.all(COUNTS.map(([collection]) => payload.count({ collection }))),
    Promise.all(
      HIDEABLE.map(([collection]) =>
        payload.count({ collection, where: { hidden: { equals: true } } }),
      ),
    ),
  ]);

  return (
    <div className="cms-widget">
      <h3>At a glance</h3>
      <dl className="cms-widget__stats">
        {COUNTS.map(([collection, label], index) => (
          <a key={collection} href={`/admin/collections/${collection}`}>
            <dt>{label}</dt>
            <dd>{counts[index]?.totalDocs ?? 0}</dd>
          </a>
        ))}
      </dl>
      <h3>Hidden from the site</h3>
      <p className="cms-widget__hidden">
        {HIDEABLE.map(([collection, label], index) => (
          <a
            key={collection}
            href={`/admin/collections/${collection}?where[hidden][equals]=true`}
          >
            {hidden[index]?.totalDocs ?? 0} {label}
          </a>
        ))}
      </p>
    </div>
  );
}
