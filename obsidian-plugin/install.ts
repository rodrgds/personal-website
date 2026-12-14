// Copies the built plugin and the rgo CSS snippet into a vault:
// OBSIDIAN_VAULT, or ~/2ndbrain. Self-hosted LiveSync carries both to every
// other device (hidden-file sync, limited to these paths), so this runs on
// one machine only. Run `bun run build` first.

import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const dist = join(import.meta.dir, "dist");
const vault = process.env.OBSIDIAN_VAULT ?? join(homedir(), "2ndbrain");
const config = join(vault, ".obsidian");
await readdir(config).catch(() => {
  console.error(`${config} not found: set OBSIDIAN_VAULT to the vault folder`);
  process.exit(1);
});

const targets = [
  {
    from: dist,
    to: join(config, "plugins", "rgo-site"),
    files: ["main.js", "manifest.json", "styles.css"],
  },
];
for (const { from, to, files } of targets) {
  await rm(to, { recursive: true, force: true });
  await mkdir(to, { recursive: true });
  for (const file of files) await cp(join(from, file), join(to, file));
  console.log(`installed ${to}`);
}
// The snippet folder holds other snippets too: replace only this file.
await mkdir(join(config, "snippets"), { recursive: true });
await cp(
  join(dist, "snippets", "rgo.css"),
  join(config, "snippets", "rgo.css"),
);
console.log(`installed ${join(config, "snippets", "rgo.css")}`);
// The rgo theme this snippet replaced.
await rm(join(config, "themes", "rgo"), { recursive: true, force: true });
