import type { APIRoute } from "astro";
import { cvPdfResponse } from "../cv/pdf";

// The full CV: photo, logos and every section.
export const GET: APIRoute = () =>
  cvPdfResponse("default", "rodrigo-dias-cv.pdf");
