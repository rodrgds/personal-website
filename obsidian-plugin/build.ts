// Builds the plugin into dist/: main.js (CommonJS, as Obsidian loads it),
// manifest.json and styles.css. Obsidian provides `obsidian`, `electron`
// and CodeMirror at runtime, so they stay out of the bundle. Also builds the
// "rgo" theme into dist/theme/: Minimal with its Flexoki colors, then the
// site's look (theme/theme.css), with the site's Geist Serif inlined.

import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = import.meta.dir;
const out = join(root, "dist");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const result = await Bun.build({
  entrypoints: [join(root, "src/main.ts")],
  outdir: out,
  naming: "main.js",
  format: "cjs",
  target: "browser",
  minify: true,
  external: ["obsidian", "electron", "@codemirror/*", "@lezer/*"],
  plugins: [
    {
      // zod re-exports every locale's messages; the site's schemas use
      // English only (set by zod itself), so leave the other 40 out.
      name: "zod-english-only",
      setup(build) {
        build.onLoad(
          { filter: /zod[\\/]v4[\\/]locales[\\/]index\.js$/ },
          () => ({
            contents: 'export { default as en } from "./en.js";',
            loader: "js",
          }),
        );
      },
    },
  ],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
await copyFile(join(root, "manifest.json"), join(out, "manifest.json"));
await copyFile(join(root, "styles.css"), join(out, "styles.css"));

const themeOut = join(out, "theme");
await mkdir(themeOut);
const font = await readFile(join(root, "../src/fonts/geist-serif-latin.woff2"));
const fontFace = `@font-face {
  font-family: "Geist Serif";
  src: url(data:font/woff2;base64,${font.toString("base64")}) format("woff2");
  font-weight: 400;
  font-display: swap;
}
`;
// Minimal applies a color scheme only with the class its settings plugin
// adds to <body>, minimal-flexoki-light or -dark. Repeating the mode class in
// their place turns Flexoki on and keeps the rules' specificity.
const minimal = (await readFile(join(root, "theme/minimal/theme.css"), "utf8"))
  .replaceAll(".minimal-flexoki-light", ".theme-light")
  .replaceAll(".minimal-flexoki-dark", ".theme-dark");
if (minimal.includes("minimal-flexoki")) {
  console.error("theme: Minimal's Flexoki classes changed");
  process.exit(1);
}
const theme = await readFile(join(root, "theme/theme.css"), "utf8");
await writeFile(join(themeOut, "theme.css"), fontFace + minimal + theme);
await copyFile(
  join(root, "theme/manifest.json"),
  join(themeOut, "manifest.json"),
);
for (const output of result.outputs) {
  console.log(`${output.path} ${(output.size / 1024).toFixed(0)} KiB`);
}
