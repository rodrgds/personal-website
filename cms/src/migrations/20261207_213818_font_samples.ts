import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-sqlite";

// Puts the font samples back in "Fonts I Love": each font's section, from
// its heading to the next one, becomes a Font sample block set in that font,
// as the post had before they were flattened. It leaves the post alone when
// it already has samples, has an unpublished draft, or no longer has those
// headings.

const STYLESHEET =
  "https://fonts.googleapis.com/css2?family=Bangers&family=Bricolage+Grotesque:wght@400;700&family=Inter:opsz,wght@14..32,100..900&family=Source+Serif+4:opsz,wght@8..72,200..900&family=JetBrains+Mono:ital,wght@0,400;0,700;1,400;1,700&display=swap";

/** Heading text to its CSS family and the stylesheet that loads it (the
 * site already has Geist Serif). */
const FONTS = new Map<string, { family: string; stylesheet?: string }>([
  ["Geist Serif", { family: "'Geist Serif', serif" }],
  ["Source Serif 4", { family: "'Source Serif 4', serif", stylesheet: STYLESHEET }],
  ["JetBrains Mono", { family: "'JetBrains Mono', monospace", stylesheet: STYLESHEET }],
  ["Bangers", { family: "'Bangers', cursive", stylesheet: STYLESHEET }],
  ["Bricolage Grotesque", { family: "'Bricolage Grotesque', sans-serif", stylesheet: STYLESHEET }],
  ["Inter", { family: "'Inter', sans-serif", stylesheet: STYLESHEET }],
]);

interface Node {
  type: string;
  tag?: string;
  text?: string;
  children?: Node[];
  fields?: { blockType?: string };
}

const textOf = (node: Node): string =>
  node.type === "text" ? (node.text ?? "") : (node.children ?? []).map(textOf).join("");

const isHeading = (node: Node) => node.type === "heading" && node.tag === "h2";

/** The children with each font's section wrapped in a sample, or null when
 * the post does not have the expected sections. */
function withSamples(children: Node[]): object[] | null {
  if (children.some((node) => node.fields?.blockType === "fontSample")) return null;
  const out: object[] = [];
  let wrapped = 0;
  for (let index = 0; index < children.length; ) {
    const node = children[index];
    const font = node && isHeading(node) ? FONTS.get(textOf(node).trim()) : undefined;
    if (!node || !font) {
      if (node) out.push(node);
      index += 1;
      continue;
    }
    let end = index + 1;
    while (end < children.length && !isHeading(children[end] as Node)) end += 1;
    out.push({
      type: "block",
      version: 2,
      format: "",
      fields: {
        id: crypto.randomUUID().replace(/-/g, "").slice(0, 24),
        blockName: "",
        blockType: "fontSample",
        family: font.family,
        stylesheet: font.stylesheet,
        body: {
          root: {
            type: "root",
            format: "",
            indent: 0,
            version: 1,
            direction: "ltr",
            children: children.slice(index, end),
          },
        },
      },
    });
    wrapped += 1;
    index = end;
  }
  return wrapped === FONTS.size ? out : null;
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
    payload.logger.info("font samples: post missing or has a draft, left alone");
    return;
  }
  // SAFETY: a rich text field's stored editor state.
  const body = post.body as unknown as { root: { children: Node[] } };
  const children = withSamples(body.root.children);
  if (!children) {
    payload.logger.info("font samples: post changed or has samples, left alone");
    return;
  }
  await payload.update({
    collection: "posts",
    id: post.id,
    data: {
      // SAFETY: the same editor state with some nodes moved into blocks.
      body: { ...body, root: { ...body.root, children } } as never,
      _status: "published",
    },
    context: { skipRefresh: true },
    depth: 0,
    req,
  });
  payload.logger.info(`font samples: ${FONTS.size} put back`);
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // The samples stay; remove them in the admin if needed.
}
