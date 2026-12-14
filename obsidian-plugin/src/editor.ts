// Live Preview: galleries drawn as on rgo.pt with their toolbar, inline
// logos, a counting {age} and hover scene names. Markdown shows again
// wherever the cursor is, like Obsidian's own embeds.

import { syntaxTree } from "@codemirror/language";
import {
  Prec,
  RangeSetBuilder,
  StateField,
  type EditorState,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { editorInfoField, editorLivePreviewField } from "obsidian";

import { splitWikiLink } from "../../src/lib/vault/conventions";
import { isSitePath } from "./check";
import {
  findGalleries,
  isGalleryHeader,
  parseGallery,
  printGallery,
  type Gallery,
} from "./gallery";
import type { AgeTicker } from "./ages";
import type { MediaIndex } from "./media";
import { ageElement, logoElement, sceneElement, type Vault } from "./render";
import { reveals } from "./reveal";
import { galleryWidget, type GalleryHost } from "./widget";

export interface EditorHost {
  vault: Vault;
  ages: AgeTicker;
  save(files: File[]): Promise<string[]>;
  ask(title: string, value: string): Promise<string | undefined>;
  choose(
    placeholder: string,
    choices: readonly string[],
  ): Promise<string | undefined>;
  pickImage(): Promise<string | undefined>;
}

/** A note under site/, shown in Live Preview (not source mode). */
function isSiteNote(state: EditorState): boolean {
  const file = state.field(editorInfoField, false)?.file;
  if (!file || !isSitePath(file.path)) return false;
  return state.field(editorLivePreviewField, false) === true;
}

function touches(state: EditorState, from: number, to: number): boolean {
  return reveals(state.selection.ranges, from, to);
}

/** The gallery block that starts on the line at `pos`, as it is now. */
function blockAt(
  view: EditorView,
  pos: number,
): { from: number; to: number; gallery: Gallery } | undefined {
  const doc = view.state.doc;
  const first = doc.lineAt(pos);
  const callout = isGalleryHeader(first.text);
  let last = first;
  while (
    callout &&
    last.number < doc.lines &&
    doc.line(last.number + 1).text.startsWith(">")
  ) {
    last = doc.line(last.number + 1);
  }
  const lines: string[] = [];
  for (let n = first.number; n <= last.number; n += 1)
    lines.push(doc.line(n).text);
  return {
    from: first.from,
    to: last.to,
    gallery: parseGallery(lines, callout),
  };
}

class GalleryWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly callout: boolean,
    readonly host: EditorHost,
  ) {
    super();
  }

  eq(other: GalleryWidget): boolean {
    return other.source === this.source && other.callout === this.callout;
  }

  toDOM(view: EditorView): HTMLElement {
    let dom: HTMLElement | undefined;
    const locate = (): ReturnType<typeof blockAt> =>
      dom ? blockAt(view, view.posAtDOM(dom)) : undefined;
    const galleryHost: GalleryHost = {
      vault: this.host.vault,
      save: (files) => this.host.save(files),
      ask: (title, value) => this.host.ask(title, value),
      choose: (placeholder, choices) => this.host.choose(placeholder, choices),
      pickImage: () => this.host.pickImage(),
      edit: (change) => {
        const block = locate();
        if (!block) return;
        const insert = printGallery(change(block.gallery)).join("\n");
        view.dispatch({ changes: { from: block.from, to: block.to, insert } });
      },
      showSource: () => {
        const block = locate();
        if (!block) return;
        view.dispatch({
          selection: { anchor: block.to },
          scrollIntoView: true,
        });
        view.focus();
      },
    };
    dom = galleryWidget(
      parseGallery(this.source.split("\n"), this.callout),
      this.host.vault,
      galleryHost,
    );
    return dom;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/** A gallery block in the note: where it is and its Markdown. */
interface Block {
  from: number;
  to: number;
  source: string;
  callout: boolean;
}

/** The galleries of a site note in Live Preview; none otherwise. */
function galleryBlocks(state: EditorState): Block[] {
  if (!isSiteNote(state)) return [];
  const doc = state.doc;
  const lines = doc.toString().split("\n");
  return findGalleries(lines).map((block) => ({
    from: doc.line(block.from + 1).from,
    to: doc.line(block.to + 1).to,
    source: lines.slice(block.from, block.to + 1).join("\n"),
    callout: block.callout,
  }));
}

/** Every gallery drawn, except where the cursor is. */
function galleryDecorations(
  state: EditorState,
  blocks: Block[],
  host: EditorHost,
): DecorationSet {
  if (!blocks.length) return Decoration.none;
  const builder = new RangeSetBuilder<Decoration>();
  for (const block of blocks) {
    if (touches(state, block.from, block.to)) continue;
    builder.add(
      block.from,
      block.to,
      Decoration.replace({
        widget: new GalleryWidget(block.source, block.callout, host),
        block: true,
      }),
    );
  }
  return builder.finish();
}

interface Galleries {
  blocks: Block[];
  decorations: DecorationSet;
}

function galleryField(host: EditorHost): Extension {
  const of = (state: EditorState, blocks: Block[]): Galleries => ({
    blocks,
    decorations: galleryDecorations(state, blocks, host),
  });
  return StateField.define<Galleries>({
    create: (state) => of(state, galleryBlocks(state)),
    update: (value, tr) => {
      // The text, the file or the mode changed: find the galleries again.
      if (
        tr.docChanged ||
        tr.startState.field(editorInfoField, false) !==
          tr.state.field(editorInfoField, false) ||
        tr.startState.field(editorLivePreviewField, false) !==
          tr.state.field(editorLivePreviewField, false)
      )
        return of(tr.state, galleryBlocks(tr.state));
      // Only the cursor moved: show or hide the Markdown of the same ones.
      if (tr.selection && value.blocks.length)
        return of(tr.state, value.blocks);
      return value;
    },
    provide: (field) =>
      EditorView.decorations.from(field, (value) => value.decorations),
  });
}

export class LogoWidget extends WidgetType {
  /** The media it is drawn with: once media.json loads or changes, the
   * logo is drawn again rather than its old DOM kept. */
  readonly media: MediaIndex;
  constructor(
    readonly target: string,
    readonly vault: Vault,
  ) {
    super();
    this.media = vault.media();
  }
  eq(other: LogoWidget): boolean {
    return other.target === this.target && other.media === this.media;
  }
  toDOM(): HTMLElement {
    return logoElement(this.target, this.vault);
  }
}

class AgeWidget extends WidgetType {
  constructor(readonly ages: AgeTicker) {
    super();
  }
  eq(): boolean {
    return true;
  }
  toDOM(): HTMLElement {
    const el = ageElement();
    this.ages.track(el);
    return el;
  }
  destroy(dom: HTMLElement): void {
    this.ages.untrack(dom);
  }
}

class SceneWidget extends WidgetType {
  constructor(readonly name: string) {
    super();
  }
  eq(other: SceneWidget): boolean {
    return other.name === this.name;
  }
  toDOM(): HTMLElement {
    return sceneElement(this.name);
  }
}

const INLINE =
  /!\[\[([^[\]\n]+?)\]\]|(\\?)\{age\}|\[[^\]\n]*\]\([^)\s]+\s+"scene:([\w-]+)"\)/g;

function inCode(state: EditorState, pos: number): boolean {
  const name = syntaxTree(state).resolveInner(pos, 1).type.name;
  return /code|math/i.test(name);
}

function inlineDecorations(view: EditorView, host: EditorHost): DecorationSet {
  const { state } = view;
  if (!isSiteNote(state)) return Decoration.none;
  const builder = new RangeSetBuilder<Decoration>();
  // The whole viewport, not visibleRanges: those leave out text that
  // Obsidian's own widgets (its image embeds) already replace.
  {
    const { from, to } = view.viewport;
    const text = state.doc.sliceString(from, to);
    for (const match of text.matchAll(INLINE)) {
      const start = from + (match.index ?? 0);
      const end = start + match[0].length;
      if (inCode(state, start)) continue;
      const [, embed, escape, scene] = match;
      if (scene) {
        builder.add(
          end,
          end,
          Decoration.widget({ widget: new SceneWidget(scene), side: 1 }),
        );
        continue;
      }
      if (touches(state, start, end)) continue;
      if (embed !== undefined) {
        const { target, options } = splitWikiLink(embed);
        if (!options.includes("logo")) continue;
        builder.add(
          start,
          end,
          Decoration.replace({ widget: new LogoWidget(target, host.vault) }),
        );
      } else if (!escape) {
        builder.add(
          start,
          end,
          Decoration.replace({ widget: new AgeWidget(host.ages) }),
        );
      }
    }
  }
  return builder.finish();
}

function inlinePlugin(host: EditorHost): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = inlineDecorations(view, host);
      }
      update(update: ViewUpdate): void {
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.selectionSet
        ) {
          this.decorations = inlineDecorations(update.view, host);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
}

/** The Live Preview extensions, ahead of Obsidian's own embeds and
 * callouts so the site's drawing wins in site notes. */
export function editorExtensions(host: EditorHost): Extension {
  return Prec.highest([
    galleryField(host),
    inlinePlugin(host),
    // Lets styles.css size Obsidian's own embed of a `|logo` picture if it
    // ever draws one here.
    EditorView.editorAttributes.of((view) =>
      isSiteNote(view.state) ? { class: "rgo-site-note" } : null,
    ),
  ]);
}
