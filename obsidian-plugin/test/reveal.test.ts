import { describe, expect, test } from "bun:test";

import { reveals } from "../src/reveal";

// "Hi ![[augustalabs.png|logo]] there": the embed runs from 3 to 29.
const from = 3;
const to = 29;
const cursor = (at: number) => ({ from: at, to: at });

describe("reveals", () => {
  test("an empty cursor inside the construct or at its edges shows the Markdown", () => {
    expect(reveals([cursor(from)], from, to)).toBe(true);
    expect(reveals([cursor(10)], from, to)).toBe(true);
    expect(reveals([cursor(to)], from, to)).toBe(true);
  });

  test("an empty cursor elsewhere keeps the drawing", () => {
    expect(reveals([cursor(0)], from, to)).toBe(false);
    expect(reveals([cursor(to + 1)], from, to)).toBe(false);
  });

  test("a range selection across the construct keeps the drawing", () => {
    expect(reveals([{ from: 0, to: 35 }], from, to)).toBe(false);
    expect(reveals([{ from: 0, to: from }], from, to)).toBe(false);
    expect(reveals([{ from: to, to: 35 }], from, to)).toBe(false);
  });

  test("a range that ends inside the shown Markdown keeps it shown", () => {
    // Shift+arrow from a cursor that had revealed the source.
    expect(reveals([{ from: 10, to: 35 }], from, to)).toBe(true);
    expect(reveals([{ from: 0, to: 12 }], from, to)).toBe(true);
  });

  test("any one of several cursors reveals", () => {
    expect(reveals([{ from: 0, to: 35 }, cursor(10)], from, to)).toBe(true);
  });
});
