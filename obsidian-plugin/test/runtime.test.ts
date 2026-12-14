import { describe, expect, test } from "bun:test";

import { AgeTicker, type TickerEnv } from "../src/ages";
import { Memo } from "../src/cache";
import { syncPollDelay } from "../src/livesync";

/** A window with a fake timer, visibility and IntersectionObserver. */
function fakeWindow() {
  let next = 1;
  const timers = new Set<number>();
  let seen: (el: Counter, intersecting: boolean) => void = () => {};
  const observed = new Set<Counter>();
  const page = { visible: true };
  const env: TickerEnv<Counter> = {
    setInterval: () => {
      const id = next++;
      timers.add(id);
      return id;
    },
    clearInterval: (id) => timers.delete(id),
    visible: () => page.visible,
    observe: (callback) => {
      seen = callback;
      return {
        observe: (el) => observed.add(el),
        unobserve: (el) => observed.delete(el),
        disconnect: () => observed.clear(),
      };
    },
  };
  return {
    env,
    page,
    timers,
    observed,
    // The observer reports only elements it watches.
    show: (el: Counter, on: boolean) => observed.has(el) && seen(el, on),
  };
}

interface Counter {
  textContent: string | null;
}
const counter = (): Counter => ({ textContent: "" });

describe("age ticker", () => {
  test("ticks only while a counter is on screen in a visible window", () => {
    const win = fakeWindow();
    const ticker = new AgeTicker(win.env);
    const a = counter();
    const b = counter();

    ticker.track(a);
    expect(ticker.running).toBe(false);

    win.show(a, true);
    expect(ticker.running).toBe(true);
    expect(a.textContent).toMatch(/^\d+\.\d{9}$/);

    ticker.track(b);
    win.show(b, true);
    win.show(a, false);
    expect(ticker.running).toBe(true);
    expect(win.timers.size).toBe(1);

    win.page.visible = false;
    ticker.sync();
    expect(ticker.running).toBe(false);
    win.page.visible = true;
    ticker.sync();
    expect(ticker.running).toBe(true);

    ticker.untrack(b);
    expect(ticker.running).toBe(false);
    expect(win.timers.size).toBe(0);
    // An untracked counter no longer starts it.
    win.show(b, true);
    expect(ticker.running).toBe(false);
  });

  test("dispose stops the timer and watching", () => {
    const win = fakeWindow();
    const ticker = new AgeTicker(win.env);
    const a = counter();
    ticker.track(a);
    win.show(a, true);
    ticker.dispose();
    expect(ticker.running).toBe(false);
    expect(win.observed.size).toBe(0);
  });
});

describe("memo", () => {
  test("recomputes only when an input changes", () => {
    const memo = new Memo<number>();
    let runs = 0;
    const get = (deps: unknown[]) => memo.get("a", deps, () => ++runs);
    expect(get([1, "x"])).toBe(1);
    expect(get([1, "x"])).toBe(1);
    expect(memo.has("a", [1, "x"])).toBe(true);
    expect(get([2, "x"])).toBe(2);
    expect(get([2, null])).toBe(3);
    memo.delete("a");
    expect(memo.has("a", [2, null])).toBe(false);
    expect(get([2, null])).toBe(4);
  });
});

describe("LiveSync polling", () => {
  test("retries quickly at start, then rarely", () => {
    expect(syncPollDelay(false, 0)).toBe(2000);
    expect(syncPollDelay(true, 0)).toBe(15_000);
    expect(syncPollDelay(false, 60_000)).toBe(15_000);
  });
});
