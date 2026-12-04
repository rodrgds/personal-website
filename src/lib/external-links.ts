// Links to other sites open in a new tab. Set on click, so links added
// after load (charts, Svelte islands) get it too; a link with its own
// target keeps it.
document.addEventListener("click", (event) => {
  const anchor =
    event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(anchor instanceof HTMLAnchorElement) || anchor.target) return;
  if (anchor.protocol !== "http:" && anchor.protocol !== "https:") return;
  if (anchor.origin === window.location.origin) return;
  anchor.target = "_blank";
  anchor.relList.add("noopener");
});
