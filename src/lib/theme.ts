// Light, dark, or the system's: chosen in the command menu and kept in
// localStorage ("theme"). The head script in BaseHead.astro sets
// html[data-theme] before the first paint; colours follow it through
// `color-scheme` and light-dark(). What CSS cannot reach is set here: the
// dark versions of logos (<source media="(prefers-color-scheme: dark)">)
// and the scheme meta tag. Scripts that draw in colour listen for
// "theme:change" on the document.

export type Theme = "system" | "light" | "dark";

const KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const system = window.matchMedia(DARK_QUERY);

function isTheme(value: string | null | undefined): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}

export function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  return isTheme(set) ? set : "system";
}

export function isDark(): boolean {
  const theme = currentTheme();
  return theme === "system" ? system.matches : theme === "dark";
}

/** The `media` for a dark logo's <source> under the current theme. */
export function darkSourceMedia(): string {
  const theme = currentTheme();
  if (theme === "system") return DARK_QUERY;
  return theme === "dark" ? "all" : "not all";
}

function applySources(): void {
  const media = darkSourceMedia();
  for (const source of document.querySelectorAll<HTMLSourceElement>(
    "picture > source[data-dark], picture > source[media*='prefers-color-scheme: dark']",
  )) {
    source.dataset.dark = "";
    source.media = media;
  }
}

export function setTheme(theme: Theme): void {
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Private windows: the choice lasts for this page only.
  }
  const apply = (): void => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute("content", theme === "system" ? "light dark" : theme);
    applySources();
    document.dispatchEvent(new CustomEvent("theme:change"));
  };
  // The page fades from one to the other where the browser can.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still && "startViewTransition" in document) {
    document.startViewTransition(apply);
  } else {
    apply();
  }
}

/** Call `listener` whenever the page turns light or dark. */
export function onThemeChange(listener: () => void): void {
  document.addEventListener("theme:change", listener);
  system.addEventListener("change", () => {
    if (currentTheme() === "system") listener();
  });
}

if (currentTheme() !== "system") {
  applySources();
  const meta = document.querySelector('meta[name="color-scheme"]');
  meta?.setAttribute("content", currentTheme());
}
