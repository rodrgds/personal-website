import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// The CV fonts are committed in src/cv/fonts. The server runs the built app
// from the repository checkout (dev, build and production alike), so the path
// resolves from the working directory; import.meta.url would point into dist/.
// System fonts are ignored so a local PDF matches the production one.
const FONT_DIRECTORY = join(process.cwd(), "src", "cv", "fonts");

/** A file written next to the .typ input, such as the photo. */
export interface TypstAsset {
  name: string;
  bytes: Uint8Array;
}

export async function compileTypstToPDF(
  source: string,
  assets: TypstAsset[] = [],
): Promise<Buffer> {
  const workingDirectory = await mkdtemp(join(tmpdir(), "rgo-cv-"));
  const inputFilePath = join(workingDirectory, "cv.typ");
  const outputFilePath = join(workingDirectory, "cv.pdf");

  try {
    await writeFile(inputFilePath, source, "utf-8");
    for (const asset of assets) {
      await writeFile(join(workingDirectory, asset.name), asset.bytes);
    }

    await execFileAsync(
      "typst",
      [
        "compile",
        "--ignore-system-fonts",
        "--font-path",
        FONT_DIRECTORY,
        inputFilePath,
        outputFilePath,
      ],
      {
        timeout: 30_000,
        env: {
          ...process.env,
          TYPST_PACKAGE_CACHE_PATH:
            process.env.TYPST_PACKAGE_CACHE_PATH ??
            `${process.env.HOME}/.cache/typst`,
        },
      },
    );

    return await readFile(outputFilePath);
  } finally {
    await rm(workingDirectory, { recursive: true, force: true });
  }
}
