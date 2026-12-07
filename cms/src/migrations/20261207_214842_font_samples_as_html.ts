import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-sqlite";

// The Font sample block is gone: in "Fonts I Love", the one post that used
// it, each sample becomes Custom HTML that opens a div in the font, the
// section's own rich text, and Custom HTML that closes it, as the post's
// Markdown had it. One Custom HTML block at the top loads the fonts. It
// leaves the post alone when it has no samples or an unpublished draft.

interface Node {
  type: string;
  children?: Node[];
  fields?: {
    blockType?: string;
    family?: string;
    stylesheet?: string;
    body?: { root: { children: Node[] } };
  };
}

const html = (markup: string) => ({
  type: "block",
  version: 2,
  format: "",
  fields: {
    id: crypto.randomUUID().replace(/-/g, "").slice(0, 24),
    blockName: "",
    blockType: "html",
    html: markup,
  },
});

const attr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** The children with each sample unwrapped between Custom HTML, or null when
 * there are none. */
function withoutSamples(children: Node[]): object[] | null {
  const stylesheets = new Set<string>();
  const out: object[] = [];
  for (const node of children) {
    const fields = node.fields;
    if (fields?.blockType !== "fontSample") {
      out.push(node);
      continue;
    }
    if (fields.stylesheet?.startsWith("https://")) stylesheets.add(fields.stylesheet);
    out.push(html(`<div style="font-family: ${attr(fields.family ?? "")}">`));
    out.push(...(fields.body?.root.children ?? []));
    out.push(html("</div>"));
  }
  if (out.length === children.length) return null;
  const links = [...stylesheets]
    .map((href) => `<link rel="stylesheet" href="${attr(href)}" />`)
    .join("\n");
  return links ? [html(links), ...out] : out;
}

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const { docs } = await payload.find({
    collection: "posts",
    where: { slug: { equals: "fonts-i-use" } },
    draft: true,
    depth: 0,
    limit: 1,
    req,
  });
  const post = docs[0];
  if (!post || post._status !== "published") {
    payload.logger.info("font samples as html: post missing or has a draft, left alone");
    return;
  }
  // SAFETY: a rich text field's stored editor state.
  const body = post.body as unknown as { root: { children: Node[] } };
  const children = withoutSamples(body.root.children);
  if (!children) {
    payload.logger.info("font samples as html: no samples, left alone");
    return;
  }
  await payload.update({
    collection: "posts",
    id: post.id,
    data: {
      // SAFETY: the same editor state with the samples unwrapped.
      body: { ...body, root: { ...body.root, children } } as never,
      _status: "published",
    },
    context: { skipRefresh: true },
    depth: 0,
    req,
  });
  payload.logger.info("font samples as html: done");
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // The Font sample block no longer exists to go back to.
}
