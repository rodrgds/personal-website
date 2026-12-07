import type { CollectionSlug, WidgetServerProps } from "payload";

const COUNTS: [CollectionSlug, string, string][] = [
  ["posts", "Posts", "/admin/collections/posts"],
  ["cv-entries", "CV entries", "/admin/collections/cv-entries"],
  ["uses", "Uses", "/admin/collections/uses"],
  ["faves", "Faves", "/admin/collections/faves"],
  ["media", "Files", "/admin/collections/media"],
];

/** How much there is, and what is not public yet: draft posts and hidden
 * rows. */
export default async function Status({ req }: WidgetServerProps) {
  const { payload } = req;
  const [counts, drafts, hiddenCv, hiddenFaves, hiddenUses] = await Promise.all(
    [
      Promise.all(COUNTS.map(([collection]) => payload.count({ collection }))),
      payload.find({
        collection: "posts",
        draft: true,
        depth: 0,
        limit: 5,
        where: { _status: { equals: "draft" } },
      }),
      payload.count({
        collection: "cv-entries",
        where: { hidden: { equals: true } },
      }),
      payload.count({
        collection: "faves",
        where: { hidden: { equals: true } },
      }),
      payload.count({
        collection: "uses",
        where: { hidden: { equals: true } },
      }),
    ],
  );

  return (
    <div className="cms-widget">
      <h3>At a glance</h3>
      <dl className="cms-widget__stats">
        {COUNTS.map(([, label, href], index) => (
          <a key={href} href={href}>
            <dt>{label}</dt>
            <dd>{counts[index]?.totalDocs ?? 0}</dd>
          </a>
        ))}
      </dl>
      <h3>Not public yet</h3>
      <ul className="cms-widget__list">
        {drafts.docs.map((post) => (
          <li key={post.id}>
            <span className="cms-widget__kind">Draft</span>
            <a href={`/admin/collections/posts/${post.id}`}>{post.title}</a>
          </li>
        ))}
        {drafts.docs.length === 0 ? (
          <li className="cms-widget__muted">No draft posts.</li>
        ) : null}
        <li className="cms-widget__muted">
          Hidden: {hiddenCv.totalDocs} CV, {hiddenFaves.totalDocs} faves,{" "}
          {hiddenUses.totalDocs} uses
        </li>
      </ul>
    </div>
  );
}
