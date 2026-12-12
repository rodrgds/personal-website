import { INK_COLORS, type Tool } from "./ink";
import {
  capturePointer,
  deckMessage,
  isTyping,
  toggleTheme,
  type DeckContext,
  type DeckMessage,
} from "./shared";
import { updateMarks } from "./marks";
import { applyStep, lastStep } from "./steps";
import { initWidgets } from "./widgets";
import { initContents, savePosition } from "./contents";

const SLIDE_WIDTH = 1920;
const SVG_NS = "http://www.w3.org/2000/svg";

type InkState = Extract<DeckMessage, { type: "ink" }>;

/** Speaker keys for the tools; T stays the timer, so no text tool here. */
const TOOL_KEYS = new Map<string, Tool>(
  Object.entries({
    v: "interact",
    p: "pen",
    h: "highlighter",
    e: "eraser",
    l: "laser",
    a: "arrow",
    r: "rect",
    o: "ellipse",
  }),
);
const NOTES_SIZE_KEY = "slides:notes-size";

/** A static, scaled copy of a slide at a given step. */
function mountPreview(
  frame: HTMLElement,
  slide: HTMLElement,
  step: number,
): void {
  frame.replaceChildren();
  const clone = slide.cloneNode(true);
  if (!(clone instanceof HTMLElement)) return;
  clone.removeAttribute("id");
  clone.removeAttribute("data-current");
  clone
    .querySelectorAll("[data-marks], [data-marks-under]")
    .forEach((svg) => svg.replaceChildren());
  clone
    .querySelectorAll<HTMLElement>("[data-widget-ready]")
    .forEach((widget) => {
      widget.removeAttribute("data-widget-ready");
    });
  const holder = document.createElement("div");
  holder.className = "speaker-scale";
  holder.append(clone);
  frame.append(holder);
  holder.style.transform = `scale(${frame.clientWidth / SLIDE_WIDTH})`;
  initWidgets(clone);
  applyStep(clone, step, false);
  requestAnimationFrame(() => updateMarks(clone, step, false));
}

function rescale(frame: HTMLElement): void {
  const holder = frame.querySelector<HTMLElement>(".speaker-scale");
  if (holder)
    holder.style.transform = `scale(${frame.clientWidth / SLIDE_WIDTH})`;
}

// This preview has no access to the broadcast channel or the saved position.
// Leaving it always returns to the live slide, even if the audience moved.
function initRehearsal(
  speaker: HTMLElement,
  slides: HTMLElement[],
  live: () => { index: number; step: number },
) {
  const open = speaker.querySelector<HTMLButtonElement>("[data-practise]");
  const dialog = speaker.querySelector<HTMLDialogElement>("[data-rehearsal]");
  const preview = dialog?.querySelector<HTMLElement>("[data-sample]");
  const place = dialog?.querySelector<HTMLElement>("[data-sample-position]");
  const screen = dialog?.querySelector<HTMLElement>("[data-live-position]");
  const notes = dialog?.querySelector<HTMLElement>(".rehearsal-text");
  const previous = dialog?.querySelector<HTMLButtonElement>("[data-earlier]");
  const next = dialog?.querySelector<HTMLButtonElement>("[data-later]");
  if (
    !open ||
    !dialog ||
    !preview ||
    !place ||
    !screen ||
    !notes ||
    !previous ||
    !next ||
    !slides[0]?.querySelector("[data-passage]")
  )
    return;
  open.hidden = false;
  let index = 0;
  let step = 0;
  const render = () => {
    const slide = slides[index];
    place.textContent = `${index + 1} / ${slides.length} · passo ${step}/${lastStep(slide)}`;
    previous.disabled = !index && !step;
    next.disabled = index === slides.length - 1 && step === lastStep(slide);
    mountPreview(preview, slide, step);
    const passages = [...slide.querySelectorAll("[data-passage]")];
    const buttons = passages.map((p, n) => {
      const b = document.createElement("button");
      b.type = "button";
      const label = document.createElement("small");
      label.textContent = n ? `Passo ${n}` : "Início";
      b.append(label, p.textContent.replace("[→]", "").trim());
      b.setAttribute("aria-current", String(n === step));
      b.onclick = () => {
        step = n;
        render();
      };
      return b;
    });
    notes.replaceChildren(...buttons);
    buttons[step]?.scrollIntoView({ block: "nearest" });
  };
  const move = (direction: number) => {
    const target = step + direction;
    if (target >= 0 && target <= lastStep(slides[index])) step = target;
    else if (slides[index + direction]) {
      index += direction;
      step = direction > 0 ? 0 : lastStep(slides[index]);
    }
    render();
  };
  const sync = () => {
    const current = live();
    screen.textContent = `Na apresentação · ${current.index + 1} · passo ${current.step}`;
  };
  open.addEventListener("click", () => {
    ({ index, step } = live());
    dialog.showModal();
    sync();
    render();
  });
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  dialog
    .querySelector("[data-return]")
    ?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "g") dialog.close();
    else if (["ArrowRight", "PageDown", " "].includes(event.key)) move(1);
    else if (["ArrowLeft", "PageUp"].includes(event.key)) move(-1);
    else return;
    event.preventDefault();
  });
  window.addEventListener("resize", () => {
    if (dialog.open) rescale(preview);
  });
  return sync;
}

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
};

export function initSpeaker({ root, slides, channel }: DeckContext): void {
  const speaker = root.querySelector<HTMLElement>("[data-speaker]");
  if (!speaker) return;
  speaker.hidden = false;
  document.title = `Orador · ${document.title}`;
  const get = (name: string) =>
    speaker.querySelector<HTMLElement>(`[data-speaker-${name}]`);
  const current = get("current");
  const upcoming = get("next");
  const following = get("following");
  const upcomingLabel = get("next-label");
  const upcomingTitle = get("next-title");
  const notes = get("notes");
  const stepsBar = get("steps");
  const title = get("title");
  const position = get("position");
  const timer = get("timer");
  const clock = get("clock");
  if (!current || !upcoming || !following || !notes) return;

  let index = 0;
  let step = 0;
  const syncRehearsal = initRehearsal(speaker, slides, () => ({ index, step }));
  let elapsed = 0;
  // The ink lives in the presenting window; this mirrors what it sends.
  let inkState: InkState | null = null;
  const inkLayer = document.createElementNS(SVG_NS, "svg");
  inkLayer.classList.add("speaker-ink");
  inkLayer.setAttribute("aria-hidden", "true");
  inkLayer.setAttribute("preserveAspectRatio", "none");
  const tools = get("tools");

  const paintInk = () => {
    if (!inkState || inkState.index !== index) {
      inkLayer.replaceChildren();
      return;
    }
    const { x, y, width, height } = inkState.rect;
    inkLayer.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
    inkLayer.innerHTML = inkState.markup;
  };

  const syncTools = () => {
    if (!inkState) return;
    const state = inkState;
    speaker.dataset.tool = state.tool;
    speaker.dataset.inkColor = state.color;
    tools?.querySelectorAll<HTMLElement>("[data-tool]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.tool === state.tool),
      );
    });
    tools?.querySelectorAll<HTMLElement>("[data-color]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.color === state.color),
      );
    });
    const disable = (action: string, disabled: boolean) => {
      const button = tools?.querySelector<HTMLButtonElement>(
        `[data-ink-action="${action}"]`,
      );
      if (button) button.disabled = disabled;
    };
    disable("undo", !state.canUndo);
    disable("redo", !state.canRedo);
  };

  const command = (
    name: Extract<DeckMessage, { type: "command" }>["name"],
    value?: string | number,
  ) => {
    channel?.postMessage({
      type: "command",
      name,
      value,
    } satisfies DeckMessage);
  };
  let startedAt = 0;
  let running = false;

  // Keep the entire cue in view, leaving a little of the preceding text
  // visible when there is room. Scrolling the script never advances the deck.
  const followPassage = () => {
    const active = notes.querySelector<HTMLElement>('[aria-current="true"]');
    if (!active) return;
    const room = notes.clientHeight - active.offsetHeight;
    const context = Math.max(0, Math.min(notes.clientHeight * 0.18, room - 4));
    notes.scrollTop = active.offsetTop - context;
  };

  const show = (target: number, targetStep: number, broadcast: boolean) => {
    index = Math.min(slides.length - 1, Math.max(0, target));
    const slide = slides[index];
    step = Math.min(lastStep(slide), Math.max(0, targetStep));
    syncRehearsal?.();
    mountPreview(current, slide, step);
    current.append(inkLayer);
    paintInk();
    const moreSteps = step < lastStep(slide);
    history.replaceState(null, "", `#${index + 1}${step ? `.${step}` : ""}`);
    if (index || step) savePosition(root, location.hash);
    const source = slide.querySelector("[data-notes]");
    const nextSlide = slides[index + 1];
    following.hidden = moreSteps || !nextSlide;
    if (following.hidden) {
      upcoming.replaceChildren();
    } else {
      mountPreview(upcoming, nextSlide, 0);
      if (upcomingLabel) upcomingLabel.textContent = `A seguir · ${index + 2}`;
      if (upcomingTitle)
        upcomingTitle.textContent = nextSlide.dataset.title ?? "";
    }

    if (source?.querySelector("[data-passage]")) {
      if (notes.dataset.slideIndex !== String(index)) {
        notes.dataset.slideIndex = String(index);
        notes.innerHTML = source.innerHTML;
        notes
          .querySelectorAll<HTMLElement>("[data-passage]")
          .forEach((p, n) => {
            p.querySelector("strong")?.remove();
            p.dataset.label = n ? `Passo ${n}` : "Início";
          });
      }
      notes.querySelector("[aria-current]")?.removeAttribute("aria-current");
      notes
        .querySelector(`[data-passage="${step}"]`)
        ?.setAttribute("aria-current", "true");
      followPassage();
      stepsBar?.replaceChildren(
        ...Array.from({ length: lastStep(slide) + 1 }, (_, n) => {
          const button = document.createElement("button");
          button.textContent = n ? String(n) : "Início";
          button.setAttribute(
            "aria-label",
            n ? `Passo ${n}` : "Início do slide",
          );
          button.setAttribute("aria-current", String(n === step));
          button.addEventListener("click", () => show(index, n, true));
          return button;
        }),
      );
    } else {
      delete notes.dataset.slideIndex;
      stepsBar?.replaceChildren();
      notes.innerHTML = source?.innerHTML ?? "<p>Sem notas.</p>";
      const clicks = [...notes.querySelectorAll<HTMLElement>("strong")].filter(
        (element) => element.textContent?.trim() === "[→]",
      );
      clicks.forEach((click, i) => {
        click.dataset.click =
          i < step - 1 ? "done" : i === step - 1 ? "current" : "later";
      });
      notes.scrollTop = 0;
      clicks[step - 1]?.scrollIntoView({ block: "start" });
    }
    if (title)
      title.textContent = `${slide.dataset.chapter ?? ""} · ${slide.dataset.title ?? ""}`;
    if (position) {
      const steps = lastStep(slide);
      position.textContent = `${index + 1} / ${slides.length}${steps ? ` · passo ${step}/${steps}` : ""}`;
    }
    if (broadcast) {
      if (!running && elapsed === 0) toggleTimer();
      channel?.postMessage({
        type: "state",
        index,
        step,
      } satisfies DeckMessage);
    }
  };

  initContents(
    root,
    slides,
    () => index,
    (target, reveal) => show(target, reveal, true),
  );
  const next = () => {
    if (step < lastStep(slides[index])) show(index, step + 1, true);
    else if (index < slides.length - 1) show(index + 1, 0, true);
  };
  const prev = () => {
    if (step > 0) show(index, step - 1, true);
    else if (index > 0) show(index - 1, lastStep(slides[index - 1]), true);
  };

  const elapsedNow = () =>
    elapsed + (running ? performance.now() - startedAt : 0);
  const toggleTimer = () => {
    if (running) {
      elapsed = elapsedNow();
      running = false;
    } else {
      startedAt = performance.now();
      running = true;
    }
    speaker.dataset.timer = running ? "running" : "paused";
  };
  const resetTimer = () => {
    elapsed = 0;
    startedAt = performance.now();
  };
  window.setInterval(() => {
    if (timer) timer.textContent = formatTime(elapsedNow());
    if (clock) {
      clock.textContent = new Date().toLocaleTimeString("pt-PT", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }, 250);

  const setNotesSize = (size: number) => {
    const px = Math.min(48, Math.max(16, size));
    speaker.style.setProperty("--notes-size", `${px}px`);
    followPassage();
    return px;
  };
  try {
    const saved = Number(window.localStorage.getItem(NOTES_SIZE_KEY));
    if (saved) setNotesSize(saved);
  } catch {
    // Keep the default size.
  }
  const adjustNotesSize = (delta: number) => {
    const currentSize = Math.round(
      parseFloat(getComputedStyle(notes).fontSize),
    );
    const size = setNotesSize(currentSize + delta);
    try {
      window.localStorage.setItem(NOTES_SIZE_KEY, String(size));
    } catch {
      // Size still applies to this view.
    }
  };

  const actions = new Map<string, () => void>(
    Object.entries({
      prev,
      next,
      timer: toggleTimer,
      reset: resetTimer,
      theme: toggleTheme,
      smaller: () => adjustNotesSize(-2),
      larger: () => adjustNotesSize(2),
    }),
  );
  speaker.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLElement>("[data-speaker-action]");
    if (button?.dataset.speakerAction)
      actions.get(button.dataset.speakerAction)?.();
  });

  tools?.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest<HTMLElement>("button");
    if (!button) return;
    if (button.dataset.tool) command("tool", button.dataset.tool);
    else if (button.dataset.color) command("color", button.dataset.color);
    else if (button.dataset.inkAction === "undo") command("undo");
    else if (button.dataset.inkAction === "redo") command("redo");
    else if (button.dataset.inkAction === "clear-slide") command("clear-slide");
    button.blur();
  });

  // ------------------------------------------------------------ pointer
  // The pointer over the current slide goes to the presenting window, in
  // slide units: it shows there as a cursor and draws with the tool.

  let drawing = false;
  const toSlide = (sample: PointerEvent) => {
    const bounds = current.getBoundingClientRect();
    const unit = bounds.width / SLIDE_WIDTH;
    return [
      (sample.clientX - bounds.left) / unit,
      (sample.clientY - bounds.top) / unit,
      sample.pressure || 0.5,
    ];
  };
  const point = (
    phase: Extract<DeckMessage, { type: "pointer" }>["phase"],
    points: number[],
    shift: boolean,
  ) => {
    channel?.postMessage({
      type: "pointer",
      phase,
      index,
      points,
      shift,
    } satisfies DeckMessage);
  };
  current.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !inkState || inkState.tool === "interact") return;
    event.preventDefault();
    capturePointer(current, event.pointerId);
    drawing = true;
    point("down", toSlide(event), event.shiftKey);
  });
  current.addEventListener("pointermove", (event) => {
    const events = event.getCoalescedEvents?.() ?? [event];
    point(
      "move",
      (events.length ? events : [event]).flatMap(toSlide),
      event.shiftKey,
    );
  });
  const lift = (event: PointerEvent) => {
    if (!drawing) return;
    drawing = false;
    point("up", toSlide(event), event.shiftKey);
  };
  current.addEventListener("pointerup", lift);
  current.addEventListener("pointercancel", lift);
  current.addEventListener("pointerleave", () => {
    if (!drawing) point("leave", [], false);
  });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || isTyping(event.target)) return;
    const key = event.key.toLowerCase();
    if (event.metaKey || event.ctrlKey) {
      if (key === "z") command(event.shiftKey ? "redo" : "undo");
      else if (key === "y") command("redo");
      else return;
      event.preventDefault();
      return;
    }
    if (event.altKey) return;
    const tool = TOOL_KEYS.get(key);
    const color = /^\d$/.test(event.key)
      ? INK_COLORS[Number(event.key) - 1]
      : undefined;
    if (tool && !event.shiftKey) {
      command("tool", tool);
      event.preventDefault();
      return;
    }
    if (color) {
      command("color", color);
      event.preventDefault();
      return;
    }
    switch (event.key) {
      case "[":
        command("size", (inkState?.size ?? 1) - 1);
        break;
      case "]":
        command("size", (inkState?.size ?? 1) + 1);
        break;
      case "c":
        command("clear-slide");
        break;
      case "C":
        command("clear-all");
        break;
      case "Escape":
        command("tool", "interact");
        break;
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case " ":
      case "Enter":
        next();
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
        prev();
        break;
      case "t":
        toggleTimer();
        break;
      case "g":
        speaker
          .querySelector<HTMLButtonElement>("[data-practise]:not([hidden])")
          ?.click();
        break;
      case "d":
        toggleTheme();
        break;
      case "+":
      case "=":
        adjustNotesSize(2);
        break;
      case "-":
        adjustNotesSize(-2);
        break;
      default:
        return;
    }
    event.preventDefault();
  });

  const observer = new ResizeObserver(() => {
    rescale(current);
    rescale(upcoming);
    followPassage();
  });
  observer.observe(current);
  observer.observe(upcoming);
  observer.observe(notes);

  channel?.addEventListener("message", (event) => {
    const message = deckMessage.safeParse(event.data);
    if (!message.success) return;
    if (message.data.type === "state") {
      show(message.data.index, message.data.step, false);
    } else if (message.data.type === "ink") {
      inkState = message.data;
      paintInk();
      syncTools();
    }
  });

  const hash = /^#?\/?(\d+)(?:\.(\d+))?$/.exec(window.location.hash);
  void document.fonts.ready.then(() => {
    show(
      hash ? Number(hash[1]) - 1 : 0,
      hash ? Number(hash[2] ?? 0) : 0,
      false,
    );
    channel?.postMessage({ type: "hello" } satisfies DeckMessage);
    root.removeAttribute("data-loading");
  });
}

export function initScript({ root, slides }: DeckContext): void {
  const script = root.querySelector<HTMLElement>("[data-script]");
  const list = root.querySelector<HTMLElement>("[data-script-list]");
  const stats = root.querySelector<HTMLElement>("[data-script-stats]");
  if (!script || !list) return;
  script.hidden = false;
  document.title = `Guião · ${document.title}`;
  let words = 0;
  let chapter = "";
  const contents = document.createElement("nav");
  contents.className = "script-contents";
  contents.setAttribute("aria-label", "Capítulos");
  const chapters = new Map<
    string,
    { link: HTMLAnchorElement; words: number }
  >();
  const find = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !(entry.target instanceof HTMLElement))
          continue;
        const frame = entry.target;
        const slide = slides[Number(frame.dataset.preview)];
        mountPreview(frame, slide, lastStep(slide));
        find.unobserve(frame);
      }
    },
    { rootMargin: "400px" },
  );
  for (const slide of slides) {
    if (slide.dataset.chapter && slide.dataset.chapter !== chapter) {
      chapter = slide.dataset.chapter;
      const heading = document.createElement("h2");
      heading.textContent = chapter;
      heading.id = `capitulo-${chapters.size + 1}`;
      const link = document.createElement("a");
      link.href = `#${heading.id}`;
      link.textContent = chapter;
      chapters.set(chapter, { link, words: 0 });
      contents.append(link);
      list.append(heading);
    }
    const item = document.createElement("article");
    item.className = "script-item";
    const frame = document.createElement("a");
    frame.className = "script-preview";
    frame.href = `${window.location.pathname}#${Number(slide.dataset.index) + 1}`;
    frame.setAttribute(
      "aria-label",
      `Abrir slide ${Number(slide.dataset.index) + 1}`,
    );
    const body = document.createElement("div");
    body.className = "script-notes";
    const heading = document.createElement("h3");
    heading.textContent = `${Number(slide.dataset.index) + 1}. ${slide.dataset.title ?? ""}`;
    const notes = slide.querySelector("[data-notes]");
    const text = document.createElement("div");
    text.innerHTML = notes?.innerHTML ?? "";
    const count = (notes?.textContent ?? "")
      .replaceAll("[→]", " ")
      .split(/\s+/)
      .filter(Boolean).length;
    words += count;
    const part = chapters.get(chapter);
    if (part) part.words += count;
    for (const passage of text.querySelectorAll<HTMLElement>(
      "[data-passage]",
    )) {
      const jump = document.createElement("a");
      jump.href = `${frame.href}.${passage.dataset.passage}`;
      jump.textContent =
        passage.dataset.passage === "0"
          ? "Início"
          : `Passo ${passage.dataset.passage}`;
      passage.querySelector("strong")?.remove();
      passage.prepend(jump, " ");
    }
    body.append(heading, text);
    item.append(frame, body);
    list.append(item);
    frame.dataset.preview = slide.dataset.index;
    find.observe(frame);
  }
  for (const { link, words } of chapters.values()) {
    const time = document.createElement("span");
    time.textContent = `${Math.max(1, Math.round(words / 125))} min`;
    link.append(time);
  }
  if (chapters.size > 1) list.before(contents);
  if (stats) {
    stats.textContent = `${slides.length} slides · ${words.toLocaleString("pt-PT")} palavras · cerca de ${Math.round(words / 125)} min a 125 palavras/min, sem pausas`;
  }
  window.addEventListener("resize", () => {
    list.querySelectorAll<HTMLElement>(".script-preview").forEach(rescale);
  });
  root.removeAttribute("data-loading");
}
