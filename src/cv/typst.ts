import type { CVProfile } from "./profiles";
import type { CVSectionKey, CVSkillGroup, ResolvedCV } from "./types";
import { CV_IDENTITY } from "./constants";
import { formatCVDate } from "./data";

function escapeTypstString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function escapeTypstContent(value: string): string {
  return escapeTypstString(value)
    .replace(/#/g, "\\#")
    .replace(/\$/g, "\\$")
    .replace(/@/g, "\\@")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>");
}

/** A Typst string literal. */
function str(value: string): string {
  return `"${escapeTypstString(value)}"`;
}

function dateRange(startDate: string, endDate?: string): string {
  return `${formatCVDate(startDate)}–${endDate ? formatCVDate(endDate) : "Present"}`;
}

function normalizeLinkValue(link: string): string {
  return link.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** A project's site as a short label: the host alone when the path is long
 * (a store listing, say). */
function siteLabel(url: string): string {
  const bare = normalizeLinkValue(url).replace(/^www\./, "");
  return bare.length <= 28 ? bare : bare.split("/")[0];
}

function bulletList(lines: string[]): string {
  return lines.map((line) => `- ${escapeTypstContent(line)}`).join("\n");
}

/** Maps logo file ids to the image files written next to the .typ input. */
type Logos = Record<string, string>;

function logoArgument(logos: Logos, id: string | undefined): string {
  const file = id ? logos[id] : undefined;
  return file ? str(file) : "none";
}

function buildEducationSection(
  entries: ResolvedCV["education"],
  logos: Logos,
  title = "Education",
): string {
  if (entries.length === 0) return "";

  const content = entries
    .map((entry) => {
      const defaultBullets = entry.grade
        ? [`${entry.grade}${entry.gradeNote ? ` - ${entry.gradeNote}` : ""}`]
        : [];
      const lines = entry.bullets.length > 0 ? entry.bullets : defaultBullets;

      return `#edu(
  logo: ${logoArgument(logos, entry.logo)},
  institution: ${str(entry.institution)},
  dates: ${str(dateRange(entry.startDate, entry.endDate))},
  degree: ${str(`${entry.degree} in ${entry.area}`)},
  location: ${str(entry.location)},
)[
${bulletList(lines)}
]`;
    })
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildExperienceSection(
  entries: ResolvedCV["experience"],
  logos: Logos,
  title = "Experience",
): string {
  if (entries.length === 0) return "";

  const content = entries
    .map(
      (entry) => `#work(
  logo: ${logoArgument(logos, entry.logo)},
  title: ${str(entry.role)},
  dates: ${str(dateRange(entry.startDate, entry.endDate))},
  company: ${str(entry.company)},
  location: ${str(entry.location)},
)[
${bulletList(entry.bullets)}
]`,
    )
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildProjectsSection(
  entries: ResolvedCV["projects"],
  logos: Logos,
  title = "Projects",
): string {
  if (entries.length === 0) return "";

  const content = entries
    .map((entry) => {
      const site = entry.url
        ? `"https://${escapeTypstString(normalizeLinkValue(entry.url))}"`
        : "none";
      const repo = entry.repo ? str(entry.repo) : "none";
      return `#project(
  logo: ${logoArgument(logos, entry.logo)},
  name: ${str(entry.name)},
  role: ${str(entry.role ?? "")},
  site: ${site},
  site-label: ${str(entry.url ? siteLabel(entry.url) : "")},
  repo: ${repo},
  dates: ${str(dateRange(entry.startDate, entry.endDate))},
)[
${bulletList(entry.bullets)}
]`;
    })
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildHonorsSection(
  honors: ResolvedCV["honors"],
  title = "Honors & Awards",
): string {
  if (honors.length === 0) return "";
  const lines = honors.map(
    (honor) =>
      honor.bullets[0] ??
      `${honor.title}, ${honor.issuer} (${formatCVDate(honor.date)})`,
  );
  return `== ${title}\n\n#indented[\n${bulletList(lines)}\n]`;
}

function buildCertificationsSection(
  certifications: ResolvedCV["certifications"],
  title = "Certifications",
): string {
  if (certifications.length === 0) return "";
  const lines = certifications.map(
    (certification) =>
      `${certification.name} (${formatCVDate(certification.issueDate)})`,
  );
  return `== ${title}\n\n#indented[\n${bulletList(lines)}\n]`;
}

/** Each group is one line, its label then its items, so a parser reads them
 * together (a two-column table came out as all labels, then all items). */
function buildSkillsSection(skills: CVSkillGroup[], title = "Skills"): string {
  if (skills.length === 0) return "";
  const lines = skills.map(
    (group) =>
      `#strong[${escapeTypstContent(group.label)}:] ${escapeTypstContent(group.items.join(", "))}`,
  );
  return `== ${title}\n\n#indented[\n${lines.join("\n\n")}\n]`;
}

// Icons from Lucide (ISC licence), the set the site uses (lucide-astro),
// except GitHub's own mark (Octicons, MIT), which reads better this small.
const ICONS = {
  mail: `<path d='m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7'/><rect x='2' y='4' width='20' height='16' rx='2'/>`,
  github: `<path fill='#6F6E69' stroke='none' transform='scale(1.5)' d='M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z'/>`,
  linkedin: `<path d='M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z'/><rect width='4' height='12' x='2' y='9'/><circle cx='4' cy='4' r='2'/>`,
  globe: `<circle cx='12' cy='12' r='10'/><path d='M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'/><path d='M2 12h20'/>`,
};

const ICON_DICTIONARY = Object.entries(ICONS)
  .map(([name, body]) => `  "${name}": icon-svg("${body}"),`)
  .join("\n");

// Non-ASCII characters are written as Typst escapes (\u{00B7}): the build
// rewrites them as JavaScript ones, which a raw string keeps as text.
// The fonts ship in src/cv/fonts (see compiler.ts): Geist Serif for the name
// and section titles, as on the site, and Geist for the rest. Each entry has
// a column for its logo, so the text of every entry lines up.
const TEMPLATE = String.raw`#let ink = rgb("1C1B1A")
#let muted = rgb("6F6E69")
#let faint = rgb("B7B5AC")
#let hairline = rgb("DAD8CE")

#let cv-fonts = (
  heading: "${CV_IDENTITY.fonts.heading}",
  body: "${CV_IDENTITY.fonts.body}",
)

#let dot = text(fill: faint)[#h(0.45em)\u{00B7}#h(0.45em)]

#let icon-svg(body) = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#6F6E69' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>" + body + "</svg>"
#let icons = (
${ICON_DICTIONARY}
)
#let icon(name) = box(height: 0.9em, baseline: 0.13em, image(bytes(icons.at(name)), format: "svg"))
#let with-icon(name, body) = box[#icon(name)#h(0.35em)#body]

#let resume(
  author: "",
  title: "",
  role: "",
  pronouns: "",
  location: "",
  email: "",
  github: "",
  github-display: "",
  linkedin: "",
  linkedin-display: "",
  personal-site: "",
  personal-site-display: "",
  photo: none,
  accent-color: ink,
  paper: "a4",
  lang: "en",
  body,
) = {
  set document(author: author, title: title)
  set page(paper: paper, margin: (x: 15mm, top: 12mm, bottom: 12mm))
  set text(font: cv-fonts.body, size: 10pt, fill: ink, lang: lang)
  set par(leading: 0.55em, spacing: 0.55em)
  set strong(delta: 200)
  set list(
    marker: text(fill: faint)[\u{2022}],
    indent: 0pt,
    body-indent: 0.55em,
    spacing: 0.42em,
  )
  show list: set block(above: 0.5em)
  show link: set text(fill: accent-color)

  show heading.where(level: 2): it => block(
    above: 1.4em,
    below: 0.1em,
    sticky: true,
    grid(
      columns: (auto, 1fr),
      column-gutter: 0.7em,
      align: (left + bottom, left + horizon),
      text(font: cv-fonts.heading, size: 16pt, weight: "regular", it.body),
      line(length: 100%, stroke: 0.5pt + hairline),
    ),
  )

  let contacts = (
    if email != "" { with-icon("mail", link("mailto:" + email, email)) },
    if github != "" { with-icon("github", link("https://" + github, github-display)) },
    if linkedin != "" { with-icon("linkedin", link("https://" + linkedin, linkedin-display)) },
    if personal-site != "" { with-icon("globe", link("https://" + personal-site, personal-site-display)) },
  ).filter(entry => entry != none)

  let intro = {
    block(below: 12pt, text(font: cv-fonts.heading, size: 30pt, tracking: -0.01em, author))
    block(below: 8pt, text(size: 11.5pt, {
      (role, location).filter(part => part != "").join(dot)
      if pronouns != "" { text(fill: muted)[#dot#pronouns] }
    }))
    text(size: 9pt, contacts.join(h(1.1em)))
  }

  if photo == none {
    intro
  } else {
    grid(
      columns: (1fr, auto),
      column-gutter: 1.5em,
      align: (left + bottom, right + horizon),
      intro,
      box(
        width: 26mm,
        height: 26mm,
        radius: 50%,
        clip: true,
        image(photo, width: 100%, height: 100%, fit: "cover"),
      ),
    )
  }
  block(above: 1.1em, below: 0pt, line(length: 100%, stroke: 0.8pt + ink))

  body
}

#let small(value) = text(size: 10pt, fill: muted, number-width: "tabular", value)

// One entry: its logo, then a head of two lines (title and what sits right
// of it, subtitle and its aside) and the bullets below. An entry is never
// split across pages.
#let entry(logo, title, right, subtitle, aside, body) = {
  let content = {
    block(below: 0pt, {
      set par(leading: 0.5em)
      text(size: 10pt, strong(title))
      h(1fr)
      right
      if subtitle != none or aside != none {
        linebreak()
        subtitle
        h(1fr)
        if aside != none { small(aside) }
      }
    })
    body
  }
  block(above: 1.05em, below: 0pt, breakable: false, if show-logos {
    grid(
      columns: (14pt, 1fr),
      column-gutter: 9pt, // 23pt in all, as in indented() below
      if logo != none {
        box(width: 14pt, height: 14pt, image(logo, width: 100%, height: 100%, fit: "contain"))
      },
      content,
    )
  } else {
    content
  })
}

#let edu(logo: none, institution: "", dates: "", degree: "", location: "", body) = entry(
  logo, institution, small(dates), degree, location, body,
)

#let work(logo: none, title: "", dates: "", company: "", location: "", body) = entry(
  logo, title, small(dates), company, location, body,
)

#let project(logo: none, name: "", role: "", site: none, site-label: "", repo: none, dates: "", body) = {
  let links = (
    if site != none { with-icon("globe", link(site, site-label)) },
    if repo != none { with-icon("github", link("https://github.com/" + repo, repo)) },
  ).filter(part => part != none)
  // Links and dates share the first line unless a role gives a second line
  // to put the dates on, so no line is left with only one thing on it.
  let right = text(size: 9pt, links.join(h(0.9em)))
  if role != "" and links.len() > 0 {
    entry(logo, name, right, text(fill: muted, role), dates, body)
  } else if role != "" {
    entry(logo, name, small(dates), text(fill: muted, role), none, body)
  } else if links.len() > 0 {
    entry(logo, name, [#right#h(0.9em)#small(dates)], none, none, body)
  } else {
    entry(logo, name, small(dates), none, none, body)
  }
}

// Lines up with the text of the entries, right of the logo column.
#let indented(body) = block(above: 0.8em, pad(left: if show-logos { 23pt } else { 0pt }, body))
`;

export interface TypstOptions {
  /** A photo file next to the .typ input, set top right in a circle. */
  photo?: string;
  /** Logo files next to the .typ input, by Directus file id. */
  logos?: Logos;
}

export function generateTypst(
  profile: CVProfile,
  cv: ResolvedCV,
  options: TypstOptions = {},
): string {
  const logos = options.logos ?? {};
  const sectionTitles = profile.sectionTitles ?? {};
  const sectionBuilders = {
    education: () =>
      buildEducationSection(cv.education, logos, sectionTitles.education),
    experience: () =>
      buildExperienceSection(cv.experience, logos, sectionTitles.experience),
    leadership: () =>
      buildExperienceSection(
        cv.leadership,
        logos,
        sectionTitles.leadership ?? "Leadership & Activities",
      ),
    projects: () =>
      buildProjectsSection(cv.projects, logos, sectionTitles.projects),
    honors: () => buildHonorsSection(cv.honors, sectionTitles.honors),
    certifications: () =>
      buildCertificationsSection(
        cv.certifications,
        sectionTitles.certifications,
      ),
    skills: () => buildSkillsSection(cv.skills, sectionTitles.skills),
  } satisfies Record<CVSectionKey, () => string>;

  const sections = (
    profile.sectionOrder ??
    ([
      "experience",
      "projects",
      "skills",
      "education",
      "leadership",
      "honors",
      "certifications",
    ] satisfies CVSectionKey[])
  )
    .map((section) => sectionBuilders[section]())
    .filter((section) => section.length > 0)
    .join("\n\n");

  const identity = profile.identity ?? {};
  const photo = options.photo ? str(options.photo) : "none";

  // Defined before the template's functions, which read it.
  return `#let show-logos = ${profile.logos !== false}

${TEMPLATE}

#show: resume.with(
  author: ${str(CV_IDENTITY.author)},
  title: ${str(profile.label)},
  role: ${str(profile.headline ?? "")},
  pronouns: ${str(identity.pronouns ?? CV_IDENTITY.pronouns)},
  location: ${str(identity.location ?? CV_IDENTITY.location)},
  email: ${str(CV_IDENTITY.email)},
  github: ${str(normalizeLinkValue(CV_IDENTITY.github))},
  github-display: ${str(identity.githubDisplay ?? normalizeLinkValue(CV_IDENTITY.github))},
  linkedin: ${str(normalizeLinkValue(CV_IDENTITY.linkedin))},
  linkedin-display: ${str(identity.linkedinDisplay ?? normalizeLinkValue(CV_IDENTITY.linkedin))},
  personal-site: ${str(normalizeLinkValue(CV_IDENTITY.personalSite))},
  personal-site-display: ${str(identity.personalSiteDisplay ?? normalizeLinkValue(CV_IDENTITY.personalSite))},
  photo: ${photo},
  accent-color: rgb(${str(CV_IDENTITY.accentColor.replace("#", ""))}),
  paper: ${str(CV_IDENTITY.paper)},
  lang: ${str(CV_IDENTITY.lang)},
)

${sections}
`;
}
