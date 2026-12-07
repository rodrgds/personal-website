import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-sqlite";

// Puts back the italic "Update:" line at the top of "Fonts I Love", as
// Rodrigo last wrote it (post version 8), which the Geist Serif rewrite
// removed. It leaves the post alone when it has the line already or an
// unpublished draft.

const LINE = "Update: my website now just uses Geist Serif, I fricking love it check it out frfr.";

const paragraph = (text: string, format: number) => ({
  type: "paragraph",
  version: 1,
  format: "",
  indent: 0,
  direction: null,
  textFormat: format,
  textStyle: "",
  children: text
    ? [{ type: "text", version: 1, detail: 0, format, mode: "normal", style: "", text }]
    : [],
});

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
    payload.logger.info("fonts update line: post missing or has a draft, left alone");
    return;
  }
  // SAFETY: a rich text field's stored editor state.
  const body = post.body as unknown as { root: { children: object[] } };
  if (JSON.stringify(body).includes("Update: my website")) {
    payload.logger.info("fonts update line: already there, left alone");
    return;
  }
  const children = [paragraph(LINE, 2), paragraph("", 0), ...body.root.children];
  await payload.update({
    collection: "posts",
    id: post.id,
    data: {
      // SAFETY: the same editor state with two paragraphs in front.
      body: { ...body, root: { ...body.root, children } } as never,
      _status: "published",
    },
    context: { skipRefresh: true },
    depth: 0,
    req,
  });
  payload.logger.info("fonts update line: put back");
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // The line stays; remove it in the admin if needed.
}
