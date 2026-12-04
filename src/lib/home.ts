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

// Closing runs it backwards, quicker: the last block goes first, then the
// bio is hidden once all have faded.
let closing: Animation[] = [];
function sink(container: HTMLElement): void {
  const to = still
    ? { opacity: 0 }
    : { opacity: 0, transform: "translateY(-6px)" };
  const children = [...container.children].reverse();
  closing = children.map((child, index) =>
    child.animate([{ opacity: 1, transform: "none" }, to], {
      duration: 200,
      delay: Math.min(index, 8) * 30,
      easing: "ease-in",
      fill: "forwards",
    }),
  );
  const done = closing.at(-1)?.finished;
  if (!done) {
    container.hidden = true;
    return;
  }
  done.then(
    () => {
      container.hidden = true;
      for (const animation of closing) animation.cancel();
      closing = [];
    },
    () => undefined,
  );
}

function open(on: boolean): void {
  if (!more || !long) return;
  for (const animation of closing) animation.cancel();
  closing = [];
  if (on) {
    long.hidden = false;
    rise(long);
  } else {
    sink(long);
  }
  more.setAttribute("aria-expanded", String(on));
  more.textContent = on ? "read less" : "read more";
  const hash = on ? "#about" : "";
  if (window.location.hash !== hash) {
    window.history.replaceState(null, "", window.location.pathname + hash);
  }
  tick();
}

more?.addEventListener("click", () =>
  open(more.getAttribute("aria-expanded") !== "true"),
);
if (window.location.hash === "#about") open(true);
