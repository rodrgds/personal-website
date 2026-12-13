// When Live Preview shows a construct's Markdown instead of its drawing.
// Like Obsidian's own embeds: a cursor inside it or at its edges shows the
// source; a range selected across it (dragging over a line, Select all)
// leaves it drawn. Shown Markdown stays shown while a selection made from
// inside it still ends inside it.

/** A selection range, as CodeMirror's SelectionRange has it. */
export interface Selected {
  from: number;
  to: number;
}

/** Whether the construct at `from`..`to` shows as Markdown. */
export function reveals(
  ranges: readonly Selected[],
  from: number,
  to: number,
): boolean {
  const inside = (at: number): boolean => at > from && at < to;
  return ranges.some((range) =>
    range.from === range.to
      ? range.from >= from && range.from <= to
      : inside(range.from) || inside(range.to),
  );
}
