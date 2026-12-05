// /uses and /faves: the item a link points to (/uses#<its anchor>, from
// the command menu) is scrolled to when it is off screen and highlighted.
// Items carry data-anchor (src/lib/anchor.ts). Picking the item already
// in the address again changes no hash, so clicks on such links count too.
import { markTarget } from "./notes";

function mark(): void {
  const anchor = decodeURIComponent(window.location.hash.slice(1));
  if (!anchor) return;
  const item = document.querySelector(`[data-anchor="${CSS.escape(anchor)}"]`);
  if (item instanceof HTMLElement) markTarget(item);
}

if (document.readyState === "complete") mark();
else window.addEventListener("load", mark, { once: true });
window.addEventListener("hashchange", mark);
document.addEventListener("click", (event) => {
  const link =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (
    link &&
    link.pathname === window.location.pathname &&
    link.hash &&
    link.hash === window.location.hash
  ) {
    window.setTimeout(mark);
  }
});
