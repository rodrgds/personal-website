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
import { ageElement, logoElement, sceneElement, type Vault } from "./render";
import { reveals } from "./reveal";
import { galleryWidget, type GalleryHost } from "./widget";

export interface EditorHost {
  vault: Vault;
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

function galleryDecorations(
  state: EditorState,
  host: EditorHost,
): DecorationSet {
  if (!isSiteNote(state)) return Decoration.none;
  const doc = state.doc;
  const lines = doc.toString().split("\n");
  const builder = new RangeSetBuilder<Decoration>();
  for (const block of findGalleries(lines)) {
    const from = doc.line(block.from + 1).from;
    const to = doc.line(block.to + 1).to;
    if (touches(state, from, to)) continue;
    const source = lines.slice(block.from, block.to + 1).join("\n");
    builder.add(
      from,
      to,
      Decoration.replace({
        widget: new GalleryWidget(source, block.callout, host),
        block: true,
      }),
    );
  }
  return builder.finish();
}

function galleryField(host: EditorHost): Extension {
  return StateField.define<DecorationSet>({
    create: (state) => galleryDecorations(state, host),
    update: (value, tr) =>
      tr.docChanged ||
      tr.selection ||
      tr.startState.field(editorLivePreviewField, false) !==
        tr.state.field(editorLivePreviewField, false)
        ? galleryDecorations(tr.state, host)
        : value,
    provide: (field) => EditorView.decorations.from(field),
  });
}

class LogoWidget extends WidgetType {
  constructor(
    readonly target: string,
    readonly vault: Vault,
  ) {
    super();
  }
  eq(other: LogoWidget): boolean {
    return other.target === this.target;
  }
  toDOM(): HTMLElement {
    return logoElement(this.target, this.vault);
  }
}

class AgeWidget extends WidgetType {
  eq(): boolean {
    return true;
  }
  toDOM(): HTMLElement {
    return ageElement();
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
          Decoration.replace({ widget: new AgeWidget() }),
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
