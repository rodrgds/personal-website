// Renders the home photo's seasonal accessories (the SVGs beside this file)
// to src/components/home/seasons/<season>.webp. They are drawn in the photo's own pixels
// (480 by 496) with 40px to the sides and 80px above to spare, which
// SeasonalPhoto.astro places to match. Pictures, not inline SVG: their
// blur and fur filters held up the home page's first paint by ~0.7s.
//
//   bun scripts/seasons/render.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const here = import.meta.dirname;
for (const file of readdirSync(here).filter((name) => name.endsWith(".svg"))) {
  const out = join(
    here,
    "../../src/components/home/seasons",
    file.replace(/svg$/, "webp"),
  );
  const info = await sharp(readFileSync(join(here, file)))
    .webp({ quality: 86, alphaQuality: 90, effort: 6 })
    .toFile(out);
  console.log(out, info.size);
}
