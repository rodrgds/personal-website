import { describe, expect, test } from "bun:test";

import { MediaIndex } from "../src/media";
import {
  assetOf,
  Coalescer,
  dataUrlOf,
  headerOf,
  injectPreview,
  PageMessageSchema,
  withTimeout,
} from "../src/preview";

const media = MediaIndex.parse(
  JSON.stringify({
    version: 1,
    files: [
      {
        id: 7,
        file: "pic one.png",
        mimeType: "image/png",
        alt: "",
        folder: "Posts",
      },
      {
        id: 9,
        file: "logo.svg",
        mimeType: "image/svg+xml",
        alt: "",
        folder: "Logos",
      },
    ],
  }),
);

describe("injectPreview", () => {
  test("puts the base and script first in the head", () => {
    const html = injectPreview(
      "<!doctype html><html><head><title>x</title></head><body></body></html>",
      120,
    );
    expect(html).toMatch(
      /<head><base href="https:\/\/rgo\.pt\/" target="_blank"><script>/,
    );
    expect(html).toContain("var y=120,");
    expect(html.indexOf("<title>")).toBeGreaterThan(html.indexOf("<script>"));
  });

  test("does not mistake <header> for the head", () => {
    const html = injectPreview("<header>a</header>", 0);
    expect(html.startsWith('<base href="https://rgo.pt/"')).toBe(true);
  });

  test("keeps the doctype first when there is no head", () => {
    const html = injectPreview("<!DOCTYPE html><p>a</p>", 0);
    expect(html.startsWith("<!DOCTYPE html><base")).toBe(true);
  });

  test("writes only a sane number as the scroll position", () => {
    expect(injectPreview("<head>", Number.NaN)).toContain("var y=0,");
    expect(injectPreview("<head>", -5)).toContain("var y=0,");
    expect(injectPreview("<head>", 10.6)).toContain("var y=11,");
  });
});

describe("assetOf", () => {
  test("maps /media/<id> URLs, resized or not, to the file", () => {
    expect(assetOf("https://rgo.pt/media/7?width=640", media)?.file).toBe(
      "pic one.png",
    );
    expect(assetOf("/media/9?width=64&format=webp", media)?.file).toBe(
      "logo.svg",
    );
  });

  test("maps a URL ending in a listed file name", () => {
    expect(assetOf("https://rgo.pt/x/pic%20one.png", media)?.id).toBe(7);
  });

  test("ignores unknown ids and other origins", () => {
    expect(assetOf("https://rgo.pt/media/8", media)).toBeUndefined();
    expect(assetOf("https://example.com/media/7", media)).toBeUndefined();
    expect(assetOf("http://[", media)).toBeUndefined();
  });
});

describe("Coalescer", () => {
  test("runs once at a time and keeps only the latest request", async () => {
    const gates: (() => void)[] = [];
    let runs = 0;
    const coalescer = new Coalescer(
      () =>
        new Promise<void>((resolve) => {
          runs++;
          gates.push(resolve);
        }),
    );
    coalescer.trigger();
    coalescer.trigger();
    coalescer.trigger();
    expect(runs).toBe(1);
    gates[0]?.();
    await Bun.sleep(0);
    expect(runs).toBe(2);
    gates[1]?.();
    await Bun.sleep(0);
    expect(runs).toBe(2);
    coalescer.trigger();
    expect(runs).toBe(3);
    gates[2]?.();
  });

  test("goes on after a run fails", async () => {
    let runs = 0;
    const coalescer = new Coalescer(async () => {
      runs++;
      throw new Error("no");
    });
    coalescer.trigger();
    await Bun.sleep(0);
    coalescer.trigger();
    await Bun.sleep(0);
    expect(runs).toBe(2);
  });
});

describe("withTimeout", () => {
  test("rejects a slow promise and passes a fast one", async () => {
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow(
      "timed out",
    );
    expect(await withTimeout(Promise.resolve(3), 10)).toBe(3);
  });
});

describe("messages and bytes", () => {
  test("accepts only the page's two messages", () => {
    expect(
      PageMessageSchema.safeParse({ type: "rgo-preview-scroll", y: 4 }).success,
    ).toBe(true);
    const { safeParse } = PageMessageSchema;
    expect(safeParse({ type: "rgo-preview-missing", src: "a" }).success).toBe(
      true,
    );
    expect(safeParse({ type: "other" }).success).toBe(false);
    expect(safeParse("x").success).toBe(false);
  });

  test("builds a data URL with the type of the extension", () => {
    const bytes = new TextEncoder().encode("hi").buffer;
    expect(dataUrlOf("a.PNG", bytes)).toBe("data:image/png;base64,aGk=");
    expect(dataUrlOf("a.bin", bytes)).toStartWith(
      "data:application/octet-stream;",
    );
  });

  test("reads a header in any case", () => {
    expect(headerOf({ "x-rgo-preview-path": "/a" }, "X-Rgo-Preview-Path")).toBe(
      "/a",
    );
  });
});
