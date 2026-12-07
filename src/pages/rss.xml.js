import rss from "@astrojs/rss";
import { SITE_TITLE, SITE_DESCRIPTION } from "../config";
import { getPosts } from "../lib/cms/content";
import { renderRichText } from "../lib/cms/richtext";

export async function GET(context) {
  const posts = await getPosts();
  const bodies = await Promise.all(
    posts.map(async (post) => (await renderRichText(post.body)).html),
  );
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site: context.site,
    items: posts.map((post, index) => ({
      title: post.title,
      description: post.description,
      pubDate: new Date(`${post.publishedAt}T12:00:00Z`),
      link: `/posts/${post.id}/`,
      categories: post.tags,
      // Media links are site-relative; feed readers need them absolute.
      content: bodies[index].replaceAll(
        'src="/media/',
        `src="${new URL("/media/", context.site)}`,
      ),
    })),
  });
}
