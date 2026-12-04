import type { CVProfile } from "./profiles";
import type { CVSectionKey, ResolvedCV } from "./types";
import { CV_IDENTITY, CV_SKILLS } from "./constants";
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

function dateRange(startDate: string, endDate?: string): string {
  return `${formatCVDate(startDate)}–${endDate ? formatCVDate(endDate) : "Present"}`;
}

function normalizeLinkValue(link: string): string {
  return link.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function formatLinkDisplay(link: string): string {
  return normalizeLinkValue(link).replace(/([/.?&=#_-])/g, "$1​");
}

function bulletList(lines: string[]): string {
  if (lines.length === 0) return "";
  return lines.map((line) => `- ${escapeTypstContent(line)}`).join("\n");
}

function buildEducationSection(
  entries: ResolvedCV["education"],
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
  institution: "${escapeTypstString(entry.institution)}",
  dates: "${escapeTypstString(dateRange(entry.startDate, entry.endDate))}",
  degree: "${escapeTypstString(`${entry.degree} in ${entry.area}`)}",
  location: "${escapeTypstString(entry.location)}",
)
${bulletList(lines)}`;
    })
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildExperienceSection(
  entries: ResolvedCV["experience"],
  title = "Experience",
): string {
  if (entries.length === 0) return "";

  const content = entries
    .map(
      (entry) => `#work(
  title: "${escapeTypstString(entry.role)}",
  dates: "${escapeTypstString(dateRange(entry.startDate, entry.endDate))}",
  company: "${escapeTypstString(entry.company)}",
  location: "${escapeTypstString(entry.location)}",
)
${bulletList(entry.bullets)}`,
    )
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildProjectsSection(
  entries: ResolvedCV["projects"],
  title = "Projects",
): string {
  if (entries.length === 0) return "";

  const content = entries
    .map((entry) => {
      const roleValue = entry.role
        ? `  role: "${escapeTypstString(entry.role)}",\n`
        : "";
      const urlValue = entry.url
        ? `  url: "${escapeTypstString(normalizeLinkValue(entry.url))}",\n`
        : "";
      const urlDisplayValue = entry.url
        ? `  url-display: "${escapeTypstString(formatLinkDisplay(entry.url))}",\n`
        : "";

      return `#project(
${roleValue}  name: "${escapeTypstString(entry.name)}",
${urlValue}  dates: "${escapeTypstString(dateRange(entry.startDate, entry.endDate))}",
${urlDisplayValue})
${bulletList(entry.bullets)}`;
    })
    .join("\n\n");

  return `== ${title}\n\n${content}`;
}

function buildHonorsSection(
  honors: ResolvedCV["honors"],
  certifications: ResolvedCV["certifications"],
  title = "Honors & Awards",
): string {
  if (honors.length === 0 && certifications.length === 0) return "";

  const honorLines = honors.map(
    (honor) =>
      honor.bullets[0] ??
      `${honor.title} - ${honor.issuer} (${formatCVDate(honor.date)})`,
  );
  const certificationLine = certifications
    .map(
      (certification) =>
        certification.bullets[0] ??
        `${certification.name} (${formatCVDate(certification.issueDate)})`,
    )
    .join("; ");

  return `== ${title}\n\n${bulletList(
    certificationLine ? [...honorLines, certificationLine] : honorLines,
  )}`;
}

function buildSkillsSection(profile: CVProfile, title = "Skills"): string {
  const skills = profile.skills;

  if (!skills) {
    return `== ${title}

- *Languages*: ${CV_SKILLS.languages.join(", ")}
- *Frameworks & Tools*: ${CV_SKILLS.frameworks.join(", ")}
- *Infrastructure*: ${CV_SKILLS.infrastructure.join(", ")}`;
  }

  const lines = [
    skills.languages && `- *Languages*: ${skills.languages.join(", ")}`,
    skills.frontendProduct &&
      `- *${skills.labels?.frontendProduct ?? "Frontend/Product"}*: ${skills.frontendProduct.join(", ")}`,
    skills.backendInfrastructure &&
      `- *${skills.labels?.backendInfrastructure ?? "Backend/Infrastructure"}*: ${skills.backendInfrastructure.join(", ")}`,
  ].filter((line): line is string => Boolean(line));

  return `== ${title}\n\n${lines.join("\n")}`;
}

// The fonts ship in src/cv/fonts (see compiler.ts). Body text is Public Sans;
// Gloock sets the name and section titles, IBM Plex Mono the dates.
const TEMPLATE = String.raw`#let ink = rgb("1C1B1A")
#let muted = rgb("6F6E69")
#let faint = rgb("B7B5AC")
#let hairline = rgb("DAD8CE")

#let dot = text(fill: faint)[#h(0.45em)·#h(0.45em)]

#let cv-fonts = (
  serif: "${CV_IDENTITY.fonts.serif}",
  sans: "${CV_IDENTITY.fonts.sans}",
  mono: "${CV_IDENTITY.fonts.mono}",
)

#let resume(
  author: "",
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
  set document(author: author, title: author + " - CV")
  set page(paper: paper, margin: (x: 17mm, top: 15mm, bottom: 15mm))
  set text(font: cv-fonts.sans, size: 9.5pt, fill: ink, lang: lang)
  set par(leading: 0.58em, spacing: 0.58em)
  set strong(delta: 200)
  set list(
    marker: text(fill: muted)[•],
    indent: 0.1em,
    body-indent: 0.6em,
    spacing: 0.5em,
  )
  show list: set block(above: 0.55em)
  show link: set text(fill: accent-color)

  show heading.where(level: 2): it => block(
    above: 1.5em,
    below: 0.2em,
    sticky: true,
    stack(
      spacing: 0.45em,
      text(font: cv-fonts.serif, size: 17pt, weight: "regular", it.body),
      line(length: 100%, stroke: 0.5pt + hairline),
    ),
  )

  let link-or-text(value, href) = if href == "" { value } else { link(href, value) }
  let contacts = (
    if pronouns != "" { text(fill: muted, pronouns) },
    if email != "" { link-or-text(email, "mailto:" + email) },
    if github != "" { link-or-text(github-display, "https://" + github) },
    if linkedin != "" { link-or-text(linkedin-display, "https://" + linkedin) },
    if personal-site != "" { link-or-text(personal-site-display, "https://" + personal-site) },
  ).filter(entry => entry != none)

  let intro = {
    block(below: 14pt, text(font: cv-fonts.serif, size: 40pt, tracking: -0.01em, author))
    block(below: 8pt, text(size: 11pt, (role, location).filter(part => part != "").join(dot)))
    text(size: 9pt, contacts.join(dot))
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

#let cv-dates(value) = text(font: cv-fonts.mono, size: 8pt, fill: muted, value)

#let entry-head(title, dates, subtitle: none, aside: none) = block(
  above: 1.15em,
  below: 0pt,
  breakable: false,
  sticky: true,
  {
    set par(leading: 0.5em)
    text(size: 10pt, strong(title))
    h(1fr)
    cv-dates(dates)
    if subtitle != none or aside != none {
      linebreak()
      subtitle
      h(1fr)
      text(size: 8.5pt, fill: muted, aside)
    }
  },
)

#let edu(institution: "", dates: "", degree: "", location: "") = entry-head(
  institution,
  dates,
  subtitle: degree,
  aside: location,
)

#let work(title: "", dates: "", company: "", location: "") = entry-head(
  title,
  dates,
  subtitle: company,
  aside: location,
)

#let project(role: "", name: "", url: "", url-display: "", dates: "") = {
  let label = if url-display != "" { url-display } else { url }
  let site = if url != "" { link("https://" + url, label) }
  let details = (
    if role != "" { text(fill: muted, role) },
    if dates != "" { site },
  ).filter(part => part != none)
  entry-head(
    name,
    if dates == "" { site } else { dates },
    subtitle: if details.len() > 0 { details.join(dot) },
  )
}
`;

export interface TypstOptions {
  /** A photo file next to the .typ input, set top right in a circle. */
  photo?: string;
}

export function generateTypst(
  profile: CVProfile,
  cv: ResolvedCV,
  options: TypstOptions = {},
): string {
  const sectionTitles = profile.sectionTitles ?? {};
  const sectionBuilders = {
    education: () =>
      buildEducationSection(cv.education, sectionTitles.education),
    experience: () =>
      buildExperienceSection(cv.experience, sectionTitles.experience),
    projects: () => buildProjectsSection(cv.projects, sectionTitles.projects),
    honors: () =>
      buildHonorsSection(cv.honors, cv.certifications, sectionTitles.honors),
    skills: () => buildSkillsSection(profile, sectionTitles.skills),
  } satisfies Record<CVSectionKey, () => string>;

  const sections = (
    profile.sectionOrder ??
    ([
      "education",
      "experience",
      "projects",
      "honors",
      "skills",
    ] satisfies CVSectionKey[])
  )
    .map((section) => sectionBuilders[section]())
    .filter((section) => section.length > 0)
    .join("\n\n");

  const identity = profile.identity ?? {};
  const photo = options.photo
    ? `"${escapeTypstString(options.photo)}"`
    : "none";

  return `${TEMPLATE}

#show: resume.with(
  author: "${escapeTypstString(CV_IDENTITY.author)}",
  role: "${escapeTypstString(profile.headline ?? "")}",
  pronouns: "${escapeTypstString(identity.pronouns ?? CV_IDENTITY.pronouns)}",
  location: "${escapeTypstString(identity.location ?? CV_IDENTITY.location)}",
  email: "${escapeTypstString(CV_IDENTITY.email)}",
  github: "${escapeTypstString(normalizeLinkValue(CV_IDENTITY.github))}",
  github-display: "${escapeTypstString(identity.githubDisplay ?? formatLinkDisplay(CV_IDENTITY.github))}",
  linkedin: "${escapeTypstString(normalizeLinkValue(CV_IDENTITY.linkedin))}",
  linkedin-display: "${escapeTypstString(identity.linkedinDisplay ?? formatLinkDisplay(CV_IDENTITY.linkedin))}",
  personal-site: "${escapeTypstString(normalizeLinkValue(CV_IDENTITY.personalSite))}",
  personal-site-display: "${escapeTypstString(identity.personalSiteDisplay ?? formatLinkDisplay(CV_IDENTITY.personalSite))}",
  photo: ${photo},
  accent-color: rgb("${escapeTypstString(CV_IDENTITY.accentColor.replace("#", ""))}"),
  paper: "${escapeTypstString(CV_IDENTITY.paper)}",
  lang: "${escapeTypstString(CV_IDENTITY.lang)}",
)

${sections}
`;
}
