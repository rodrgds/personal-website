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

// The long bio comes in as the page does: each paragraph or picture block
// rises in turn, 60ms apart and capped (fades only with reduced motion).
function rise(container: HTMLElement): void {
  const from = still
    ? { opacity: 0 }
    : { opacity: 0, transform: "translateY(8px)" };
  [...container.children].forEach((child, index) => {
    child.animate([from, { opacity: 1, transform: "none" }], {
      duration: 500,
      delay: Math.min(index, 12) * 60,
      easing: "ease",
      fill: "backwards",
    });
  });
}

function open(on: boolean): void {
  if (!more || !long) return;
  long.hidden = !on;
  if (on) rise(long);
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
