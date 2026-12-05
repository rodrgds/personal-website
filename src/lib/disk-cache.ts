// Files that outlive a restart. Every deploy restarts the server, and
// without these the first visit after one waited for the public database to
// be built from Directus and every stat to be worked out again (about 10s).
// systemd gives the service its cache directory as $CACHE_DIRECTORY; other
// runs use one under the system temp directory.
import {
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIRECTORY =
  process.env.CACHE_DIRECTORY?.split(":")[0] ||
  join(tmpdir(), "personal-site-cache");

/** A cached file and when it was written, or null when there is none. */
export async function readCache(
  name: string,
): Promise<{ data: Uint8Array<ArrayBuffer>; at: number } | null> {
  const path = join(DIRECTORY, name);
  try {
    const [data, info] = await Promise.all([readFile(path), stat(path)]);
    return { data: new Uint8Array(data), at: info.mtimeMs };
  } catch {
    return null;
  }
}

/**
 * Writes a cached file whole (to a temporary name, then renamed) and removes
 * the others whose names start with `replaces`.
 */
export async function writeCache(
  name: string,
  data: Uint8Array | string,
  replaces?: string,
): Promise<void> {
  try {
    await mkdir(DIRECTORY, { recursive: true });
    const temporary = join(DIRECTORY, `${name}.${process.pid}.tmp`);
    await writeFile(temporary, data);
    await rename(temporary, join(DIRECTORY, name));
    if (!replaces) return;
    for (const other of await readdir(DIRECTORY)) {
      if (other !== name && other.startsWith(replaces)) {
        await unlink(join(DIRECTORY, other)).catch(() => undefined);
      }
    }
  } catch (error) {
    console.error(`[cache] could not write ${name}`, error);
  }
}
