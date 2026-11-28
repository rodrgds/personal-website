// Data the TTY reads from /api/tty.json, shared by the route and the client.
import { isJsonObject } from "../json";
import type { JsonObject, JsonValue } from "../json";

export interface TtyLink {
  label: string;
  href: string;
  note?: string;
  date?: string;
  isNew?: boolean;
}

export interface TtyFave extends TtyLink {
  rating: number;
  comment?: string;
}

export interface TtyProject extends TtyLink {
  status: string;
  name?: string;
  endDate?: string;
  tags: string[];
  bullets: string[];
  url?: string;
  repo?: string;
}

export interface TtyPost extends TtyLink {
  slug: string;
  description: string;
  tags: string[];
  body: string;
}

export interface TtyData {
  about: {
    name: string;
    born: string;
    birthDate: string;
    role: string;
    study: string;
    into: string[];
    offline: string[];
    email: string;
  };
  pages: TtyLink[];
  now: TtyLink[];
  projects: TtyProject[];
  writing: TtyPost[];
  uses: Array<{ group: string; items: TtyLink[] }>;
  faves: Array<{ group: string; items: TtyFave[] }>;
  socials: TtyLink[];
  cv: TtyLink[];
}

const LISTS = [
  "pages",
  "now",
  "projects",
  "writing",
  "uses",
  "faves",
  "socials",
  "cv",
] as const;

/**
 * The endpoint is our own and typed on the server, so the client only checks
 * the outer shape: an `about` record and every list present.
 */
export function isTtyData(json: JsonValue): json is JsonObject & TtyData {
  if (!isJsonObject(json) || !isJsonObject(json.about)) return false;
  return LISTS.every((key) => Array.isArray(json[key]));
}
