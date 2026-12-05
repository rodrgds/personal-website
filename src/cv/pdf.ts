import { compileTypstToPDF, type TypstAsset } from "./compiler";
import { getCVCollectionsData, resolveCVProfile } from "./data";
import { cvProfiles, type CVProfileSlug } from "./profiles";
import { generateTypst } from "./typst";
import { getHomepageContent } from "../lib/cms/homepage";
import { getLogos } from "../lib/cms/logos";
import { fileIdOf } from "../lib/cms/media";
import { load } from "../lib/cms/media-cache";

// The CV PDFs (/cv.pdf and /resume.pdf), rendered on request from Directus,
// so a CV edit shows without a deploy.

// A PDF only changes when its Typst source does; compiling takes a second.
// The last one of each profile is kept.
const last = new Map<CVProfileSlug, { source: string; pdf: Promise<Buffer> }>();

function compileCached(
  slug: CVProfileSlug,
  source: string,
  assets: TypstAsset[],
): Promise<Buffer> {
  const cached = last.get(slug);
  if (cached?.source === source) return cached.pdf;
  const pdf = compileTypstToPDF(source, assets);
  pdf.catch(() => {
    if (last.get(slug)?.pdf === pdf) last.delete(slug);
  });
  last.set(slug, { source, pdf });
  return pdf;
}

/**
 * The home page photo as a 400px JPEG, named after its Directus file id so a
 * new photo changes the Typst source and so the cached PDF. Without a photo,
 * or when Directus fails, the CV is compiled without one.
 */
async function loadPhoto(): Promise<TypstAsset | undefined> {
  try {
    const id = fileIdOf((await getHomepageContent()).imageSrc);
    if (!id) return undefined;
    const entry = await load(`/assets/${id}?width=400&format=jpg`);
    if (entry === "missing" || entry === "failed") return undefined;
    return { name: `photo-${id}.jpg`, bytes: new Uint8Array(entry.body) };
  } catch {
    return undefined;
  }
}

// Logos tagged `white` or `monochrome` turn black, as the site's CSS does on
// a light page (filter: brightness(0)), so they print dark on the paper.
const DARKEN = encodeURIComponent(
  JSON.stringify([["modulate", { brightness: 0 }]]),
);

/**
 * The logos of the CV's entries, by file id, as files named after the id, so a
 * new logo changes the Typst source and so the cached PDF. A logo that fails
 * to load is left out.
 */
interface LoadedLogo {
  id: string;
  file: TypstAsset;
}

async function loadLogos(ids: string[]): Promise<LoadedLogo[]> {
  const known = await getLogos().catch(() => undefined);
  if (!known) return [];
  const loaded = await Promise.all(
    [...new Set(ids)].map(async (id): Promise<LoadedLogo | undefined> => {
      const logo = known.get(id);
      if (!logo) return undefined;
      const darken = /logo-(needs-invert|exact-monochrome)/.test(logo.classes);
      const entry = await load(
        `/assets/${id}?width=96&withoutEnlargement=true&format=png${darken ? `&transforms=${DARKEN}` : ""}`,
      ).catch(() => "failed" as const);
      if (entry === "missing" || entry === "failed") return undefined;
      const type = entry.headers.find(([name]) => name === "content-type")?.[1];
      const extension = type?.includes("svg") ? "svg" : "png";
      return {
        id,
        file: {
          name: `logo-${id}${darken ? "-dark" : ""}.${extension}`,
          bytes: new Uint8Array(entry.body),
        },
      };
    }),
  );
  return loaded.filter((logo) => logo !== undefined);
}

/** A profile's CV as a PDF response, saved as `filename`. */
export async function cvPdfResponse(
  slug: CVProfileSlug,
  filename: string,
): Promise<Response> {
  const profile = cvProfiles[slug];
  const [collections, photo] = await Promise.all([
    getCVCollectionsData(),
    profile.photo === false ? undefined : loadPhoto(),
  ]);
  const resolvedCV = resolveCVProfile(collections, profile);
  const logos =
    profile.logos === false
      ? []
      : await loadLogos(
          [
            ...resolvedCV.education,
            ...resolvedCV.experience,
            ...resolvedCV.leadership,
            ...resolvedCV.projects,
          ]
            .map((entry) => entry.logo)
            .filter((id) => id !== undefined),
        );
  const typstSource = generateTypst(profile, resolvedCV, {
    photo: photo?.name,
    logos: Object.fromEntries(logos.map(({ id, file }) => [id, file.name])),
  });
  const files = logos.map((logo) => logo.file);
  const pdfBuffer = await compileCached(
    slug,
    typstSource,
    photo ? [photo, ...files] : files,
  );

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
