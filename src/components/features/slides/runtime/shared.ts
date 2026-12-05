import { z } from "astro/zod";

// The presenting window and the speaker view talk over a BroadcastChannel.
// The presenting window owns the ink: the speaker sends its pointer (in the
// slide's own 1920 by 1080 units) and tool commands, and gets back the ink
// on the current slide and the tool state to show.
export const INK_COMMANDS = [
  "tool",
  "color",
  "size",
  "undo",
  "redo",
  "clear-slide",
  "clear-all",
] as const;

export const deckMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("state"), index: z.number(), step: z.number() }),
  z.object({ type: z.literal("hello") }),
  z.object({
    type: z.literal("pointer"),
    phase: z.enum(["move", "down", "up", "leave"]),
    index: z.number(),
    /** x, y, pressure triples in slide units. */
    points: z.array(z.number()),
    shift: z.boolean(),
  }),
  z.object({
    type: z.literal("command"),
    name: z.enum(INK_COMMANDS),
    value: z.union([z.string(), z.number()]).optional(),
  }),
  z.object({
    type: z.literal("ink"),
    index: z.number(),
    rect: z.object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }),
    markup: z.string(),
    tool: z.string(),
    color: z.string(),
    size: z.number(),
    canUndo: z.boolean(),
    canRedo: z.boolean(),
  }),
]);
export type DeckMessage = z.infer<typeof deckMessage>;

export interface DeckContext {
  root: HTMLElement;
  slug: string;
  slides: HTMLElement[];
  channel: BroadcastChannel | null;
}

const THEME_KEY = "slides:theme";

export function toggleTheme(): void {
  const root = document.documentElement;
  const theme = root.dataset.deckTheme === "light" ? "dark" : "light";
  root.dataset.deckTheme = theme;
  root.style.colorScheme = theme;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The theme still changes for this page view.
  }
}

export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest("input, textarea, select, [contenteditable='true']") !== null
  );
}

/** Pointer capture can fail for synthetic or already-released pointers. */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Drawing and panning still work without capture.
  }
}
