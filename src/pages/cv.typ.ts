import type { APIRoute } from "astro";
import { getCVCollectionsData, resolveCVProfile } from "../cv/data";
import { cvProfiles } from "../cv/profiles";
import { generateTypst } from "../cv/typst";

// Rendered on request from Directus, so a CV edit shows without a deploy.

export const GET: APIRoute = async () => {
  const profile = cvProfiles.default;

  const collections = await getCVCollectionsData();
  const resolvedCV = resolveCVProfile(collections, profile);
  // No photo: the .typ is a standalone download, and a photo would be a file
  // the reader does not have. The PDF route adds it. The fonts are in
  // src/cv/fonts (`typst compile --font-path src/cv/fonts`).
  const typstSource = generateTypst(profile, resolvedCV);

  return new Response(typstSource, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="rodrigo-dias-cv.typ"`,
    },
  });
};
