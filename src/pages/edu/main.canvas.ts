// GET /edu/main.canvas: the JSON Canvas the /edu map draws. It is
// site/pages/edu.canvas in the vault snapshot (CONTENT_DIR), which the
// owner edits in Obsidian; without one, or if it does not parse, the copy
// bundled with the site (src/edu/main.canvas) is served.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { APIRoute } from "astro";
import { z } from "zod";

import bundled from "../../edu/main.canvas?raw";
import { readEnv } from "../../lib/vault/store";

// Enough to tell a canvas from a broken or empty file; webpage.js checks
// the nodes themselves.
const CanvasSchema = z.looseObject({ nodes: z.array(z.unknown()).min(1) });

function isCanvas(text: string): boolean {
  try {
    return CanvasSchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

async function fromVault(): Promise<string | null> {
  const dir = readEnv("CONTENT_DIR");
  if (!dir) return null;
  const path = join(dir, "site", "pages", "edu.canvas");
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    return null;
  }
  if (isCanvas(text)) return text;
  console.warn(
    `[vault] ${path}: not a canvas with nodes, serving the bundled one`,
  );
  return null;
}

export const GET: APIRoute = async () =>
  new Response((await fromVault()) ?? bundled, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
