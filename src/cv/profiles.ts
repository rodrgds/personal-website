import type { CVSectionKey } from "./types";

export interface CVProfile {
  label: string;
  headline?: string;
  /** The home page photo, round, top right of the PDF. On unless false. */
  photo?: boolean;
  identity?: {
    pronouns?: string;
    location?: string;
    githubDisplay?: string;
    linkedinDisplay?: string;
    personalSiteDisplay?: string;
  };
  include?: {
    education?: string[];
    experience?: string[];
    projects?: string[];
    certifications?: string[];
    honors?: string[];
  };
  sectionOrder?: CVSectionKey[];
  sectionTitles?: Partial<Record<CVSectionKey, string>>;
  sortStrategy?: "date-desc" | "alphabetical";
  overrides?: Record<string, string[]>;
  skills?: {
    labels?: {
      frontendProduct?: string;
      backendInfrastructure?: string;
    };
    languages?: string[];
    frontendProduct?: string[];
    backendInfrastructure?: string[];
  };
}

const defaultProfile: CVProfile = {
  label: "Rodrigo Dias - CV",
  headline: "Software Engineer",
  sortStrategy: "date-desc",
};

export const cvProfiles = {
  default: defaultProfile,
} as const;

export type CVProfileSlug = keyof typeof cvProfiles;
