// Saving new pictures into site/assets: a name for each (asked, since logos
// are found by name), the file, and its entry in media.json.

import { Notice, type App } from "obsidian";

import {
  addMedia,
  assetName,
  ASSETS,
  MEDIA_JSON,
  suggestedName,
  type MediaIndex,
  type NewMedia,
} from "./media";
import { askAssetName } from "./ui";

async function imageSize(
  file: File,
): Promise<{ width?: number; height?: number }> {
  if (file.type === "image/svg+xml") return {};
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return {};
  }
}

/** Ask a name for each picture in `files`, save it in site/assets without
 * overwriting anything, and list it in media.json. The new file names, in
 * order; a picture whose dialog was cancelled is left out. */
export async function saveAssets(
  app: App,
  media: MediaIndex,
  files: File[],
): Promise<string[]> {
  const vault = app.vault;
  const names: string[] = [];
  const added: NewMedia[] = [];
  const taken = (name: string): boolean =>
    names.includes(name) ||
    vault.getAbstractFileByPath(`${ASSETS}/${name}`) !== null ||
    media.byName.has(name);
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    const now = new Date();
    const chosen = await askAssetName(
      app,
      file,
      suggestedName(file.name),
      (name) => assetName(file.name, taken, now, name),
    );
    if (chosen === undefined) continue;
    const name = assetName(file.name, taken, now, chosen);
    if (!vault.getFolderByPath(ASSETS)) await vault.createFolder(ASSETS);
    await vault.createBinary(`${ASSETS}/${name}`, await file.arrayBuffer());
    names.push(name);
    added.push({ file: name, mimeType: file.type, ...(await imageSize(file)) });
  }
  if (!added.length) return names;
  const json = vault.getFileByPath(MEDIA_JSON);
  try {
    if (json) await vault.process(json, (text) => addMedia(text, added));
    else await vault.create(MEDIA_JSON, addMedia(undefined, added));
  } catch (error) {
    new Notice(
      `rgo.pt: saved ${names.join(", ")} but could not add it to media.json (${String(error)})`,
    );
  }
  new Notice(`rgo.pt: added ${names.join(", ")} to site/assets`);
  return names;
}
