// `{age}` counters tick only while one is on screen and the window is
// visible: each counter is watched with an IntersectionObserver for as long
// as its widget or section lives, and the timer runs only while one of them
// intersects the viewport.

import { liveAge } from "./render";

/** How often a visible counter updates; its ninth decimal moves every
 * ~32 ms, so this reads as counting without redrawing every frame. */
export const AGE_TICK_MS = 80;

/** What a counter needs: its text. */
interface Counter {
  textContent: string | null;
}

/** What the ticker needs from the window, so it can be tested without one. */
export interface TickerEnv<E extends Counter = Element> {
  setInterval(run: () => void, ms: number): number;
  clearInterval(id: number): void;
  visible(): boolean;
  /** Calls `seen(el, intersecting)` as elements enter or leave the screen. */
  observe(seen: (el: E, intersecting: boolean) => void): {
    observe(el: E): void;
    unobserve(el: E): void;
    disconnect(): void;
  };
}

export class AgeTicker<E extends Counter = Element> {
  /** Counters on screen now. */
  private readonly shown = new Set<E>();
  private timer: number | undefined;
  private readonly observer: ReturnType<TickerEnv<E>["observe"]>;

  constructor(private readonly env: TickerEnv<E>) {
    this.observer = env.observe((el, intersecting) => {
      if (intersecting) this.shown.add(el);
      else this.shown.delete(el);
      this.sync();
    });
  }

  /** Whether the timer is running. */
  get running(): boolean {
    return this.timer !== undefined;
  }

  track(el: E): void {
    this.observer.observe(el);
  }

  untrack(el: E): void {
    this.observer.unobserve(el);
    this.shown.delete(el);
    this.sync();
  }

  /** Start or stop the timer: it runs only while a counter is on screen in
   * a visible window. Call when the window's visibility changes. */
  sync(): void {
    const wanted = this.shown.size > 0 && this.env.visible();
    if (wanted && this.timer === undefined) {
      this.tick();
      this.timer = this.env.setInterval(() => this.tick(), AGE_TICK_MS);
    } else if (!wanted && this.timer !== undefined) {
      this.env.clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private tick(): void {
    const text = liveAge();
    for (const el of this.shown) el.textContent = text;
  }

  dispose(): void {
    this.observer.disconnect();
    this.shown.clear();
    this.sync();
  }
}

/** The ticker for Obsidian's window. */
export function windowTicker(): AgeTicker {
  return new AgeTicker({
    setInterval: (run, ms) => window.setInterval(run, ms),
    clearInterval: (id) => window.clearInterval(id),
    visible: () => document.visibilityState === "visible",
    observe: (seen) => {
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) seen(entry.target, entry.isIntersecting);
      });
      return {
        observe: (el) => observer.observe(el),
        unobserve: (el) => observer.unobserve(el),
        disconnect: () => observer.disconnect(),
      };
    },
  });
}
