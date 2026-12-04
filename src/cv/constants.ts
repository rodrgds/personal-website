export const CV_IDENTITY = {
  author: "Rodrigo Dias",
  pronouns: "he/him",
  location: "Vila Nova de Gaia, Porto, Portugal",
  email: "me@rgo.pt",
  github: "url.rgo.pt/github",
  linkedin: "url.rgo.pt/linkedin",
  personalSite: "rgo.pt",
  /** Links only; a calmer orange than the site's, for print. */
  accentColor: "#A8460F",
  /** Families shipped in src/cv/fonts, so production needs no system fonts. */
  fonts: {
    serif: "Gloock",
    sans: "Public Sans",
    mono: "IBM Plex Mono",
  },
  paper: "a4",
  lang: "en",
};

export const CV_SKILLS = {
  languages: [
    "TypeScript",
    "JavaScript",
    "Python",
    "SQL",
    "C/C++",
    "Java",
    "PHP",
    "Go",
    "Bash",
  ],
  frameworks: [
    "SvelteKit",
    "Next.js",
    "React",
    "React Native",
    "Astro",
    "Tailwind CSS",
  ],
  infrastructure: [
    "Linux",
    "NixOS",
    "Docker/Podman",
    "Cloudflare",
    "PostgreSQL",
    "SQLite",
    "CI/CD",
  ],
};
