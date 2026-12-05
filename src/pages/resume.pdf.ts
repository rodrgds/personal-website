import type { APIRoute } from "astro";
import { cvPdfResponse } from "../cv/pdf";

// One page for job portals: no photo or logos, the strongest entries.
export const GET: APIRoute = () =>
  cvPdfResponse("resume", "rodrigo-dias-resume.pdf");
