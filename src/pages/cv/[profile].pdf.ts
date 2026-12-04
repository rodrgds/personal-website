import type { APIRoute } from "astro";
import { compileTypstToPDF, type TypstAsset } from "../../cv/compiler";
import { getCVCollectionsData, resolveCVProfile } from "../../cv/data";
import { cvProfiles, type CVProfileSlug } from "../../cv/profiles";
import { generateTypst } from "../../cv/typst";
import { getHomepageContent } from "../../lib/cms/homepage";
import { fileIdOf } from "../../lib/cms/media";
import { load } from "../../lib/cms/media-cache";

// Rendered on request from Directus, so a CV edit shows without a deploy.

// The PDF only changes when its Typst source does; compiling takes a second.
let last: { source: string; pdf: Promise<Buffer> } | undefined;

function compileCached(source: string, assets: TypstAsset[]): Promise<Buffer> {
  if (last?.source !== source) {
    const pdf = compileTypstToPDF(source, assets);
    pdf.catch(() => {
      if (last?.pdf === pdf) last = undefined;
    });
    last = { source, pdf };
  }
  return last.pdf;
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

export const GET: APIRoute = async ({ params }) => {
  const profileSlug = params.profile;
  // SAFETY: checked with `in` against cvProfiles in the same expression.
  const profile =
    profileSlug !== undefined && profileSlug in cvProfiles
      ? cvProfiles[profileSlug as CVProfileSlug]
      : undefined;

  if (!profile) {
    return new Response(`CV profile "${params.profile}" not found.`, {
      status: 404,
    });
  }

  const [collections, photo] = await Promise.all([
    getCVCollectionsData(),
    profile.photo === false ? undefined : loadPhoto(),
  ]);
  const resolvedCV = resolveCVProfile(collections, profile);
  const typstSource = generateTypst(profile, resolvedCV, {
    photo: photo?.name,
  });
  const pdfBuffer = await compileCached(typstSource, photo ? [photo] : []);

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="rodrigo-dias-cv-${profileSlug}.pdf"`,
      "Cache-Control": "public, max-age=300",
    },
  });
};
