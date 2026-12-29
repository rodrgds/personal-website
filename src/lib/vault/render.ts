// Vault Markdown rendered against the current snapshot: embeds resolve to
// its media, wikilinks to its published posts and CV entries.

import { isHoverScene } from "../../../cms/src/scenes";
import type { MarkdownBody, RenderOptions, Rendered } from "../cms/richtext";
import { renderMermaid } from "../mermaid";
import type { VaultContext } from "./conventions";
import { renderVaultHtml } from "./markdown";
import { getSnapshot, type Snapshot } from "./store";

/** What a note's Markdown can reach in `snapshot`. */
export function contextOf(snapshot: Snapshot, path: string): VaultContext {
  return {
    media(target) {
      const name = target.split("/").pop() ?? "";
      const file = snapshot.media.byName.get(name.trim());
      if (!file) return undefined;
      const id = String(file.id);
      return { id, alt: file.alt ?? "", logo: snapshot.logos.get(id) };
    },
    note: (name) => snapshot.noteUrls.get(name),
    isScene: isHoverScene,
    diagram(source) {
      try {
        return renderMermaid(source).svg;
      } catch (error) {
        console.warn(`[vault] ${path}: a diagram could not be drawn: ${error}`);
        return undefined;
      }
    },
    warn: (message) => console.warn(`[vault] ${path}: ${message}`),
  };
}

export async function renderMarkdown(
  body: MarkdownBody,
  options: RenderOptions = {},
): Promise<Rendered> {
  const snapshot = await getSnapshot();
  return renderVaultHtml(
    body.markdown,
    contextOf(snapshot, body.path),
    options,
  );
}
