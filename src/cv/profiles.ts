import type { CVSectionKey } from "./types";

export interface CVProfile {
  label: string;
  headline?: string;
  /** The home page photo, round, top right of the PDF. On unless false. */
  photo?: boolean;
  /** Each entry's logo, left of its text. On unless false. */
  logos?: boolean;
  identity?: {
    pronouns?: string;
    location?: string;
    githubDisplay?: string;
    linkedinDisplay?: string;
    personalSiteDisplay?: string;
  };
  /** Entry ids per section, in the order they print: a CV leads with its
   * strongest work. A section without a list shows every entry, newest
   * first; Leadership & Activities shows only what is listed. */
  include?: {
    education?: string[];
    experience?: string[];
    leadership?: string[];
    projects?: string[];
    certifications?: string[];
    honors?: string[];
  };
  sectionOrder?: CVSectionKey[];
  sectionTitles?: Partial<Record<CVSectionKey, string>>;
  /** Bullets for the PDF in place of an entry's own, by "<section>/<id>". */
  overrides?: Record<string, string[]>;
}

// Experience leads: the work, then the projects, before school.
const sectionOrder: CVSectionKey[] = [
  "experience",
  "projects",
  "skills",
  "education",
  "leadership",
  "honors",
  "certifications",
];

/** The full CV, /cv.pdf: the site's design, photo and logos. */
const defaultProfile: CVProfile = {
  label: "Rodrigo Dias - CV",
  headline: "Software Engineer",
  include: {
    experience: ["augusta-labs", "dias-solutions", "necho", "necho-intern"],
    leadership: ["acm-feup", "feup-tutor"],
    projects: [
      "openpost",
      "arcade",
      "montra",
      "unis-easy",
      "homelab",
      "openfloat",
    ],
    education: ["feup", "colegio-gaia"],
    honors: ["tecla-2024", "codespring-2026", "tecla-2023"],
    certifications: [
      "cs50-ai",
      "securiti-ai",
      "google-cybersecurity",
      "iso27001",
      "mit-missing-semester",
    ],
  },
  sectionOrder,
  overrides: {
    "education/feup": [],
    "education/colegio-gaia": ["Final grade: 19.9/20, top of class"],
  },
};

/** One page for job portals, /resume.pdf: no photo or logos, which some
 * applicant tracking systems misread, and only the strongest entries. */
const resumeProfile: CVProfile = {
  label: "Rodrigo Dias - Resume",
  headline: "Software Engineer",
  photo: false,
  logos: false,
  identity: { pronouns: "" },
  include: {
    experience: ["augusta-labs", "dias-solutions", "necho", "necho-intern"],
    projects: ["openpost", "arcade", "montra"],
    education: ["feup"],
    honors: ["tecla-2024", "codespring-2026"],
    certifications: [],
  },
  sectionOrder,
  overrides: {
    "education/feup": [],
    "experience/necho": [
      "Built core features for Cybersecure.pt, a multi-tenant cybersecurity SaaS: real-time dashboards, assessment workflows, PDF reports, RBAC and MFA with WebAuthn",
      "Worked across Next.js, TypeScript, Express.js, Socket.IO, MariaDB with Drizzle ORM, Stripe and AWS S3",
    ],
    "experience/dias-solutions": [
      "Build, deploy and maintain client web applications and their infrastructure (Linux servers, CI/CD, backups, disaster recovery) with SvelteKit, PHP, Docker and Cloudflare",
    ],
    "projects/openpost": [
      "Founded and lead an open-source social media publishing platform, grown to 1,000+ GitHub stars and 150+ forks since its launch in March 2026",
      "Built scheduling, publishing, analytics, and API, CLI and MCP automation, self-hosted as one Go binary",
    ],
    "projects/arcade": [
      "Built lcom-ng, a native runtime that runs Minix-based C coursework without a virtual machine",
      "Compiled 300+ student-built games to WebAssembly, playable in the browser without an install",
      "Measured and cut search time by about 70% and the page's initial DOM by 77%",
    ],
    "projects/montra": [
      "Building regional fashion search across stores from natural-language queries, product links and images, on PostgreSQL, Meilisearch and pgvector/CLIP similarity",
    ],
  },
};

export const cvProfiles = {
  default: defaultProfile,
  resume: resumeProfile,
} as const;

export type CVProfileSlug = keyof typeof cvProfiles;
