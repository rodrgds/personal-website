// The home page: "read more" opens the long bio (the `about` page) under
// the short one. The long bio is also /#about,
// where the old /about links land. The age in it (<span id="age">) counts
// up while it is shown.
const more = document.querySelector<HTMLButtonElement>("main .read-more");
const long = document.getElementById("about");
const age = document.getElementById("age");
const born = Date.UTC(2006, 11, 2);
const YEAR_MS = 31556952000;
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function tick(): void {
  if (!age || !long) return;
  age.textContent = ((Date.now() - born) / YEAR_MS).toFixed(still ? 2 : 9);
  if (!long.hidden && !still) window.requestAnimationFrame(tick);
}

function open(on: boolean): void {
  if (!more || !long) return;
  long.hidden = !on;
  more.setAttribute("aria-expanded", String(on));
  more.textContent = on ? "read less" : "read more";
  const hash = on ? "#about" : "";
  if (window.location.hash !== hash) {
    window.history.replaceState(null, "", window.location.pathname + hash);
  }
  tick();
}

more?.addEventListener("click", () => open(Boolean(long?.hidden)));
if (window.location.hash === "#about") open(true);
