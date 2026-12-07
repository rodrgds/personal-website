import type { WidgetServerProps } from "payload";

const day = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** Every post, drafts first, then newest: what is public and where. */
export default async function Posts({ req }: WidgetServerProps) {
  const { docs } = await req.payload.find({
    collection: "posts",
    draft: true,
    depth: 0,
    limit: 12,
    sort: "-publishedAt",
    select: {
      title: true,
      slug: true,
      publishedAt: true,
      unlisted: true,
      _status: true,
    },
  });
  const rows = [...docs].sort(
    (a, b) => Number(b._status === "draft") - Number(a._status === "draft"),
  );

  return (
    <div className="cms-widget">
      <div className="cms-widget__head">
        <h3>Posts</h3>
        <a
          href="/admin/collections/posts/create"
          className="cms-widget__action"
        >
          New post
        </a>
      </div>
      <ul className="cms-widget__list">
        {rows.map((post) => {
          const draft = post._status === "draft";
          return (
            <li key={post.id}>
              <a href={`/admin/collections/posts/${post.id}`}>
                {post.title || "Untitled"}
              </a>
              {draft ? (
                <span className="cms-chip cms-chip--draft">draft</span>
              ) : null}
              {post.unlisted ? (
                <span className="cms-chip">unlisted</span>
              ) : null}
              {post.publishedAt ? (
                <time dateTime={post.publishedAt}>
                  {day.format(new Date(post.publishedAt))}
                </time>
              ) : (
                <time>no date</time>
              )}
              {!draft && post.slug ? (
                <a
                  href={`https://rgo.pt/posts/${post.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="cms-widget__out"
                  aria-label={`${post.title} on rgo.pt`}
                >
                  ↗
                </a>
              ) : (
                <span className="cms-widget__out" />
              )}
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="cms-widget__muted">No posts yet.</li>
        ) : null}
      </ul>
    </div>
  );
}
