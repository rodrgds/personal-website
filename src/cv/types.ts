import type { RichText } from "../lib/cms/richtext";

export interface ExperienceData {
  company: string;
  role: string;
  short?: string;
  orgShort?: string;
  type:
    | "full-time"
    | "part-time"
    | "internship"
    | "contract"
    | "self-employed"
    | "volunteer";
  location: string;
  startDate: string;
  endDate?: string;
  url?: string;
  logo?: string;
  image?: string;
  tags: string[];
  featured: boolean;
  bullets?: string[];
  related?: string[];
}

export interface ProjectData {
  name: string;
  short?: string;
  tagline?: string;
  cover?: string;
  startDate: string;
  endDate?: string;
  url?: string;
  repo?: string;
  demoVideo?: string;
  logo?: string;
  logoSize?: number;
  image?: string;
  tags: string[];
  category: "personal" | "university";
  featured: boolean;
  status: "active" | "archived" | "wip" | "paused";
  cvRole?: string;
  bullets?: string[];
  related?: string[];
}

export interface EducationData {
  institution: string;
  short?: string;
  degree: string;
  area: string;
  location: string;
  startDate: string;
  endDate?: string;
  grade?: string;
  gradeNote?: string;
  url?: string;
  logo?: string;
  image?: string;
  activities: string[];
  tags: string[];
  bullets?: string[];
  related?: string[];
}

export interface CertificationData {
  name: string;
  short?: string;
  issuer: string;
  orgShort?: string;
  issueDate: string;
  expiryDate?: string;
  credentialUrl?: string;
  logo?: string;
  image?: string;
  tags: string[];
  bullets?: string[];
  related?: string[];
}

export interface HonorData {
  title: string;
  short?: string;
  issuer: string;
  orgShort?: string;
  date: string;
  association?: string;
  url?: string;
  logo?: string;
  image?: string;
  tags: string[];
  bullets?: string[];
  related?: string[];
}

export interface CVCollectionEntry<T> {
  /** The slug, as in /cv/<id>. */
  id: string;
  /** The Payload document id, for edit links. */
  cmsId: number;
  /** The vault note, for edit links; unset with Payload. */
  notePath?: string;
  data: T;
  /** The rich text body, when the entry has one. */
  body?: RichText;
}

/** A line of the PDF's Skills section: "Languages: TypeScript, ...". */
export interface CVSkillGroup {
  label: string;
  items: string[];
}

export interface CVCollectionsData {
  skills: CVSkillGroup[];
  experience: CVCollectionEntry<ExperienceData>[];
  projects: CVCollectionEntry<ProjectData>[];
  education: CVCollectionEntry<EducationData>[];
  certifications: CVCollectionEntry<CertificationData>[];
  honors: CVCollectionEntry<HonorData>[];
}

export interface CVEducation {
  slug: string;
  /** Payload media id of the logo. */
  logo?: string;
  institution: string;
  degree: string;
  area: string;
  location: string;
  startDate: string;
  endDate?: string;
  grade?: string;
  gradeNote?: string;
  bullets: string[];
  related?: RelatedItem[];
}

export interface CVExperience {
  slug: string;
  /** Payload media id of the logo. */
  logo?: string;
  company: string;
  role: string;
  type: string;
  location: string;
  startDate: string;
  endDate?: string;
  url?: string;
  tags: string[];
  bullets: string[];
  related?: RelatedItem[];
}

export interface CVProject {
  slug: string;
  /** Payload media id of the logo. */
  logo?: string;
  name: string;
  startDate: string;
  endDate?: string;
  url?: string;
  repo?: string;
  role?: string;
  status: "active" | "archived" | "wip" | "paused";
  tags: string[];
  bullets: string[];
  related?: RelatedItem[];
}

export interface CVCertification {
  slug: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl?: string;
  bullets: string[];
  related?: RelatedItem[];
}

export interface CVHonor {
  slug: string;
  title: string;
  issuer: string;
  date: string;
  bullets: string[];
  related?: RelatedItem[];
}

export interface RelatedItem {
  slug: string;
  title: string;
}

export interface ResolvedCV {
  skills: CVSkillGroup[];
  education: CVEducation[];
  experience: CVExperience[];
  /** Experience entries the profile shows apart, as Leadership & Activities. */
  leadership: CVExperience[];
  projects: CVProject[];
  certifications: CVCertification[];
  honors: CVHonor[];
}

export type CVSectionKey =
  | "education"
  | "experience"
  | "leadership"
  | "projects"
  | "honors"
  | "certifications"
  | "skills";
