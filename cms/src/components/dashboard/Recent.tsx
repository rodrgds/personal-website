import type { WidgetServerProps } from "payload";

/** Collections the recent list looks at, with a short label for each. */
type ContentSlug =
  | "posts"
  | "cv-entries"
  | "cv-skills"
  | "uses"
  | "faves"
  | "socials";

const SOURCES: [ContentSlug, string][] = [
  ["posts", "Post"],
  ["cv-entries", "CV"],
  ["cv-skills", "Skills"],
  ["uses", "Use"],
  ["faves", "Fave"],
  ["socials", "Social"],
];

interface Named {
  id: number | string;
  title?: string | null;
  name?: string | null;
  label?: string | null;
}

const titleOf = (doc: Named) =>
  doc.title || doc.name || doc.label || "Untitled";

interface Row {
  href: string;
  kind: string;
  title: string;
  updatedAt: string;
  draft: boolean;
}

const when = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** The last things edited, across every content collection, with drafts
 * marked. */
export default async function Recent({ req }: WidgetServerProps) {
  const lists = await Promise.all(
    SOURCES.map(async ([collection, kind]) => {
      const { docs } = await req.payload.find({
        collection,
        depth: 0,
        draft: true,
        limit: 8,
        sort: "-updatedAt",
      });
      return docs.map((doc): Row => ({
        href: `/admin/collections/${collection}/${doc.id}`,
        kind,
        title: titleOf(doc),
        updatedAt: doc.updatedAt,
        draft: "_status" in doc && doc._status === "draft",
      }));
    }),
  );
  const rows = lists
    .flat()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 10);

  return (
    <div className="cms-widget">
      <h3>Recently edited</h3>
      <ul className="cms-widget__list">
        {rows.map((row) => (
          <li key={row.href}>
            <span className="cms-widget__kind">{row.kind}</span>
            <a href={row.href}>{row.title}</a>
            {row.draft ? (
              <span className="cms-chip cms-chip--draft">draft</span>
            ) : null}
            <time dateTime={row.updatedAt}>
              {when.format(new Date(row.updatedAt))}
            </time>
          </li>
        ))}
      </ul>
    </div>
  );
}
