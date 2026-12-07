const ACTIONS = [
  ["New post", "/admin/collections/posts/create"],
  ["New CV entry", "/admin/collections/cv-entries/create"],
  ["New fave", "/admin/collections/faves/create"],
  ["New use", "/admin/collections/uses/create"],
  ["Upload files", "/admin/collections/media/create"],
];

// The about text is the homepage's About tab.
const PAGES = [
  ["Home page", "/admin/globals/homepage"],
  ["About text", "/admin/globals/homepage"],
  ["CV skills", "/admin/collections/cv-skills"],
  ["Socials", "/admin/collections/socials"],
];

const SITE = [
  ["rgo.pt", "https://rgo.pt"],
  ["About", "https://rgo.pt/about"],
  ["CV PDF", "https://rgo.pt/cv.pdf"],
  ["Résumé PDF", "https://rgo.pt/resume.pdf"],
  ["Stats", "https://rgo.pt/stats"],
];

/** Shortcuts to what gets written most, and to the live site. */
export default function QuickActions() {
  return (
    <div className="cms-widget">
      <h3>Write</h3>
      <div className="cms-widget__actions">
        {ACTIONS.map(([label, href]) => (
          <a key={label} href={href} className="cms-widget__action">
            {label}
          </a>
        ))}
      </div>
      <h3>Edit</h3>
      <div className="cms-widget__actions">
        {PAGES.map(([label, href]) => (
          <a
            key={label}
            href={href}
            className="cms-widget__action cms-widget__action--quiet"
          >
            {label}
          </a>
        ))}
      </div>
      <h3>Site</h3>
      <div className="cms-widget__actions">
        {SITE.map(([label, href]) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="cms-widget__action cms-widget__action--quiet"
          >
            {label} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
