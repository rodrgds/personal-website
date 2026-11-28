// Thin entry for the tty: binds its triggers and loads the view and the shell
// (tty.ts) on first use, so no page pays for them up front. The module is
// prefetched on idle, which makes the first open feel instant.
type TtyModule = typeof import("./tty");

let loaded: Promise<TtyModule> | null = null;
let ready: TtyModule | null = null;

function load(): Promise<TtyModule> {
  loaded ??= import("./tty").then((module) => {
    ready = module;
    return module;
  });
  return loaded;
}

export function openTty(command?: string): void {
  if (ready) ready.openTty(command);
  else void load().then((module) => module.openTty(command));
}

export function closeTty(): void {
  ready?.closeTty();
}

function prefetchOnIdle(): void {
  const start = (): void => void load().catch(() => undefined);
  if ("requestIdleCallback" in window)
    window.requestIdleCallback(start, { timeout: 4000 });
  else globalThis.setTimeout(start, 2000);
}

export function mountTty(): void {
  document.addEventListener("click", (event) => {
    const trigger =
      event.target instanceof Element
        ? event.target.closest("[data-tty-open]")
        : null;
    if (!trigger) return;
    event.preventDefault();
    openTty(trigger.getAttribute("data-tty-open") || undefined);
  });
  document.addEventListener("astro:before-swap", closeTty);
  prefetchOnIdle();
}
