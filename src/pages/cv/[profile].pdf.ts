import type { APIRoute } from "astro";
import { compileTypstToPDF } from "../../cv/compiler";
import { getCVCollectionsData, resolveCVProfile } from "../../cv/data";
import { cvProfiles, type CVProfileSlug } from "../../cv/profiles";
import { generateTypst } from "../../cv/typst";

// Rendered on request from Directus, so a CV edit shows without a deploy.

// The PDF only changes when its Typst source does; compiling takes a second.
let last: { source: string; pdf: Promise<Buffer> } | undefined;

function compileCached(source: string): Promise<Buffer> {
  if (last?.source !== source) {
    const pdf = compileTypstToPDF(source);
    pdf.catch(() => {
      if (last?.pdf === pdf) last = undefined;
    });
    last = { source, pdf };
  }
  return last.pdf;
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

  const collections = await getCVCollectionsData();
  const resolvedCV = resolveCVProfile(collections, profile);
  const typstSource = generateTypst(profile, resolvedCV);
  const pdfBuffer = await compileCached(typstSource);

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="rodrigo-dias-cv-${profileSlug}.pdf"`,
      "Cache-Control": "public, max-age=300",
    },
  });
};
