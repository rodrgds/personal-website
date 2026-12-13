import { describe, expect, test } from "bun:test";
import { parse } from "yaml";

import { splitFrontmatter } from "../../src/lib/vault/conventions";
import { FOLDERS, folderOf } from "../../src/lib/vault/schemas";
import { checkNote } from "../src/check";
import { logoQuery, rankLogos } from "../src/logos";
import { addMedia, assetName, MediaIndex, suggestedName } from "../src/media";
import { pageUrl } from "../src/site";
import {
  CV_KINDS,
  FAVE_KINDS,
  newNote,
  slugify,
  type NoteKind,
} from "../src/templates";

describe("new note templates", () => {
  const cases: [NoteKind, string, string][] = [
    ["post", "Fonts I: Love & Hate", ""],
    ["use", "Ghostty", ""],
    ...CV_KINDS.map((kind): [NoteKind, string, string] => [
      "cv",
      "Ark #2",
      kind,
    ]),
    ...FAVE_KINDS.map((kind): [NoteKind, string, string] => [
      "fave",
      "true",
      kind,
    ]),
  ];
  test.each(cases)(
    "%s %s (%s) is a draft that passes its schema once published",
    (kind, title, variant) => {
      const note = newNote(
        kind,
        title,
        variant,
        new Date("2026-12-13T10:00:00Z"),
      );
      const folder = folderOf(note.path.replace(/^site\//, ""));
      expect(folder).toBeDefined();
      if (!folder) return;
      const data = parse(splitFrontmatter(note.content).yaml);
      expect(data.publish).toBe(false);
      expect(checkNote(note.path, note.content)).toEqual({
        state: "draft",
        folder,
        issues: [],
      });
      const published = FOLDERS[folder].safeParse({ ...data, publish: true });
      expect(published.success).toBe(true);
      expect(data.title ?? data.name).toBe(title);
    },
  );

  test("slugs", () => {
    expect(slugify("Olá, Mundo! 2026")).toBe("ola-mundo-2026");
    expect(newNote("post", "Fonts I Love", "").path).toBe(
      "site/posts/fonts-i-love.md",
    );
  });
});

describe("checkNote", () => {
  const post = (front: string): string => `---\n${front}\n---\nBody`;
  test("outside site/ or its folders", () => {
    expect(checkNote("journal/today.md", post("publish: true")).state).toBe(
      "outside",
    );
    expect(checkNote("site/assets/x.md", post("publish: true")).state).toBe(
      "outside",
    );
    expect(
      checkNote("site/posts/.trash/x.md", post("publish: true")).state,
    ).toBe("outside");
  });
  test("a string true is a draft", () => {
    const check = checkNote(
      "site/posts/a.md",
      post('publish: "true"\nslug: a\ntitle: A\npublishedAt: 2026-01-01'),
    );
    expect(check).toEqual({ state: "draft", folder: "posts", issues: [] });
  });
  test("published with errors is not served", () => {
    const check = checkNote(
      "site/cv/projects/a.md",
      post("publish: true\nslug: a b\nkind: job\nname: A\nstartDate: 2026"),
    );
    expect(check.state).toBe("invalid");
    expect(check.folder).toBe("cv");
    expect(check.issues.map((issue) => issue.split(":")[0])).toEqual([
      "slug",
      "kind",
      "startDate",
    ]);
  });
  test("bad YAML", () => {
    expect(checkNote("site/posts/a.md", post("publish: [true")).state).toBe(
      "invalid",
    );
  });
  test("valid", () => {
    expect(
      checkNote("site/pages/home.md", post("publish: true\ntitle: Rodrigo"))
        .state,
    ).toBe("published");
  });
});

describe("logos", () => {
  const logos = [
    "augustalabs.png",
    "aws.png",
    "astro.png",
    "react.png",
    "feup.png",
    "jetbrains.svg",
  ].map((file) => ({ file, alt: "" }));
  test("prefix first, then fuzzy", () => {
    expect(
      rankLogos("a", logos)
        .map((l) => l.file)
        .slice(0, 3),
    ).toEqual(["aws.png", "astro.png", "augustalabs.png"]);
    expect(rankLogos("re", logos).map((l) => l.file)).toEqual(["react.png"]);
    expect(rankLogos("agl", logos).map((l) => l.file)).toEqual([
      "augustalabs.png",
    ]);
    expect(rankLogos("brains", logos).map((l) => l.file)).toEqual([
      "jetbrains.svg",
    ]);
    expect(rankLogos("zzz", logos)).toEqual([]);
  });
  test("alt text matches too", () => {
    expect(
      rankLogos("faculdade", [
        { file: "feup.png", alt: "Faculdade de Engenharia" },
      ]).length,
    ).toBe(1);
  });
  test("a colon opens the list only after a space or line start", () => {
    expect(logoQuery("built with :rea")).toEqual({ query: "rea", start: 11 });
    expect(logoQuery(":aws")).toEqual({ query: "aws", start: 0 });
    expect(logoQuery("at 10:30")).toBeUndefined();
    expect(logoQuery("https://x")).toBeUndefined();
    expect(logoQuery("note: ")).toBeUndefined();
  });
});

describe("media.json", () => {
  const existing = `${JSON.stringify(
    {
      version: 1,
      files: [
        {
          id: 3,
          file: "a.png",
          mimeType: "image/png",
          alt: "",
          contrast: null,
          darkVariant: 7,
          folder: "Logos",
          directusId: null,
        },
        {
          id: 7,
          file: "a-dark.png",
          mimeType: "image/png",
          alt: "",
          contrast: null,
          darkVariant: null,
          folder: "Logos",
          directusId: null,
        },
      ],
    },
    null,
    2,
  )}\n`;

  test("adds files under new ids and keeps the old entries", () => {
    const out = addMedia(existing, [
      { file: "shot.png", mimeType: "image/png", width: 800, height: 600 },
      { file: "a.png", mimeType: "image/png" },
      { file: "d.svg", mimeType: "image/svg+xml" },
    ]);
    const index = MediaIndex.parse(out);
    expect(index.problems).toEqual([]);
    expect(index.get("shot.png")).toMatchObject({
      id: 8,
      width: 800,
      height: 600,
      folder: null,
    });
    expect(index.get("d.svg")?.id).toBe(9);
    expect(index.byName.size).toBe(4);
    expect(
      out.startsWith(
        existing.slice(0, existing.lastIndexOf("  ]")).trimEnd().slice(0, 40),
      ),
    ).toBe(true);
  });

  test("a logo's dark variant and tone come from the site's rule", () => {
    const index = MediaIndex.parse(existing);
    const file = index.get("site/assets/a.png");
    expect(file && index.logo(file)).toEqual({ classes: "logo", dark: "7" });
    expect(index.logos().map((f) => f.file)).toEqual(["a-dark.png", "a.png"]);
  });

  test("new asset names are safe and unique", () => {
    const taken = new Set(["shot.png"]);
    expect(assetName("Shot.PNG", (n) => taken.has(n))).toBe("shot-2.png");
    expect(assetName("my [best] pic#1.jpg", () => false)).toBe(
      "my-best-pic-1.jpg",
    );
    expect(
      assetName("image.png", () => false, new Date("2026-12-13T10:11:12Z")),
    ).toBe("pasted-20261213-101112.png");
  });

  test("the naming dialog starts from the file's name, empty for the clipboard", () => {
    expect(suggestedName("Augusta Labs Logo.PNG")).toBe("augusta-labs-logo");
    expect(suggestedName("Café_Noir.v2.jpg")).toBe("cafe-noir-v2");
    expect(suggestedName("image.png")).toBe("");
    expect(suggestedName("Pasted image 20261213101112.png")).toBe("");
  });

  test("a chosen name is slugified, keeps the extension and never overwrites", () => {
    const taken = new Set(["augusta.png", "augusta-2.png"]);
    const now = new Date("2026-12-13T10:11:12Z");
    expect(assetName("image.png", (n) => taken.has(n), now, "Augusta")).toBe(
      "augusta-3.png",
    );
    expect(assetName("x.SVG", () => false, now, "  Sérgio's Logo! ")).toBe(
      "sergio-s-logo.svg",
    );
    expect(assetName("image.png", () => false, now, "")).toBe(
      "pasted-20261213-101112.png",
    );
    expect(assetName("noextension", () => false, now, "a")).toBe("a.png");
  });

  test("a new file goes into an empty or missing media.json as id 1", () => {
    const out = addMedia(undefined, [{ file: "a.png", mimeType: "image/png" }]);
    expect(JSON.parse(out)).toEqual({
      version: 1,
      files: [
        {
          id: 1,
          file: "a.png",
          mimeType: "image/png",
          alt: "",
          contrast: null,
          darkVariant: null,
          folder: null,
        },
      ],
    });
  });
});

describe("pageUrl", () => {
  test("by folder", () => {
    expect(pageUrl("posts", "x", { slug: "fonts-i-use" })).toBe(
      "https://rgo.pt/posts/fonts-i-use",
    );
    expect(pageUrl("cv", "ark", { slug: "ark" })).toBe("https://rgo.pt/cv/ark");
    expect(pageUrl("faves", "x", { title: "Dune: Part Two" })).toBe(
      "https://rgo.pt/faves#:~:text=Dune%3A%20Part%20Two",
    );
    expect(pageUrl("pages", "about", {})).toBe("https://rgo.pt/about");
    expect(pageUrl("pages", "home", {})).toBe("https://rgo.pt/");
  });
});
