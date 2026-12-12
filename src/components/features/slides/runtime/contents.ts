import { isTyping } from "./shared";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const key = (root: HTMLElement, name: string) =>
  `slides:${name}:${root.dataset.slug}`;

function stored(root: HTMLElement, name: string) {
  try {
    return localStorage.getItem(key(root, name)) ?? "";
  } catch {
    return "";
  }
}

function save(root: HTMLElement, name: string, value: string) {
  try {
    localStorage.setItem(key(root, name), value);
  } catch {
    /* The index is usable in private browsing too. */
  }
}

const positionKey = (root: HTMLElement) =>
  root.hasAttribute("data-recording") ? "recording-position" : "position";

export function savePosition(root: HTMLElement, hash: string) {
  save(root, positionKey(root), hash);
}
export function savedPosition(root: HTMLElement) {
  const found = /^#(\d+)(?:\.(\d+))?$/.exec(stored(root, positionKey(root)));
  return found
    ? { index: Number(found[1]) - 1, step: Number(found[2] ?? 0) }
    : null;
}

export function initContents(
  root: HTMLElement,
  slides: HTMLElement[],
  current: () => number,
  jump: (index: number, step: number) => void,
) {
  const dialog = root.querySelector<HTMLDialogElement>("[data-index-dialog]");
  const input = dialog?.querySelector<HTMLInputElement>("[data-find-slide]");
  const chapters = dialog?.querySelector<HTMLSelectElement>(
    "[data-find-chapter]",
  );
  const kind = dialog?.querySelector<HTMLSelectElement>("[data-slide-type]");
  const markedOnly =
    dialog?.querySelector<HTMLInputElement>("[data-marked-only]");
  const mark = dialog?.querySelector<HTMLButtonElement>("[data-mark-position]");
  const resume = dialog?.querySelector<HTMLButtonElement>("[data-resume]");
  const record = dialog?.querySelector<HTMLAnchorElement>("[data-record]");
  const list = dialog?.querySelector<HTMLElement>("[data-index-results]");
  if (
    !dialog ||
    !input ||
    !chapters ||
    !list ||
    !kind ||
    !markedOnly ||
    !mark ||
    !resume ||
    !record
  )
    return;
  let marked = new Set<number>();

  const items = slides.map((slide, index) => {
    const { chapter = "", title = "" } = slide.dataset;
    const exercise = slide.hasAttribute("data-exercise");
    const pause = slide.hasAttribute("data-pause");
    const text = normalize(`${chapter} ${title} ${slide.textContent}`);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${index + 1}. ${title}`;
    if (exercise) button.dataset.exercise = "";
    if (pause) button.dataset.pause = "";
    button.addEventListener("click", () => {
      dialog.close();
      jump(index, 0);
    });
    return { chapter, exercise, pause, text, button };
  });
  for (const chapter of new Set(items.map((item) => item.chapter))) {
    if (chapter) chapters.add(new Option(chapter, chapter));
  }
  chapters.hidden = chapters.length === 1;
  kind.hidden = !items.some((item) => item.exercise);
  if (!items.some((item) => item.pause))
    kind.querySelector('[value="pause"]')?.remove();

  const filter = () => {
    const query = normalize(input.value.trim());
    const words = query.split(/\s+/);
    const number = /^\d+$/.test(query) ? Number(query) : null;
    const results = document.createDocumentFragment();
    let last = "";
    items.forEach(({ chapter, exercise, pause, text, button }, index) => {
      if (chapters.value && chapters.value !== chapter) return;
      if (kind.value === "exercise" && !exercise) return;
      if (kind.value === "pause" && !pause) return;
      if (markedOnly.checked && !marked.has(index)) return;
      if (
        number !== null
          ? index + 1 !== number
          : !words.every((word) => text.includes(word))
      )
        return;
      if (last !== chapter) {
        const heading = document.createElement("h3");
        heading.textContent = chapter;
        results.append(heading);
        last = chapter;
      }
      button.setAttribute("aria-current", String(index === current()));
      button.toggleAttribute("data-marked", marked.has(index));
      results.append(button);
    });
    list.replaceChildren(
      results.childElementCount ? results : "Sem resultados.",
    );
    list.scrollTop = 0;
    mark.textContent = marked.has(current())
      ? "Remover marca"
      : "Marcar para rever";
  };
  mark.addEventListener("click", () => {
    const index = current();
    if (marked.has(index)) marked.delete(index);
    else marked.add(index);
    save(root, "marked", [...marked].join(","));
    filter();
    list
      .querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "center" });
  });
  const open = () => {
    marked = new Set(
      stored(root, "marked").split(",").filter(Boolean).map(Number),
    );
    const last = savedPosition(root);
    resume.hidden = !last || !items[last.index];
    if (last) {
      resume.textContent = `Retomar · ${last.index + 1} · passo ${last.step}`;
      resume.onclick = () => {
        dialog.close();
        jump(last.index, last.step);
      };
    }
    record.href = `?gravar${location.hash}`;
    if (root.dataset.mode === "canvas") record.target = "_self";
    input.value = "";
    chapters.value = "";
    kind.value = "";
    markedOnly.checked = false;
    filter();
    dialog.showModal();
    input.focus();
    items[current()].button.scrollIntoView({ block: "center" });
  };
  root
    .querySelectorAll("[data-index-open]")
    .forEach((button) => button.addEventListener("click", open));
  dialog.addEventListener("input", filter);
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.target === input && event.key === "Enter") {
      event.preventDefault();
      list.querySelector("button")?.click();
    }
    if (!(event.target instanceof Node)) return;
    if (event.target !== input && !list.contains(event.target)) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const matches = [...list.querySelectorAll("button")];
    const index = matches.findIndex((button) => button === event.target);
    if (event.key === "ArrowUp" && index === 0) input.focus();
    else matches[index + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
  });
  window.addEventListener("keydown", (event) => {
    if (
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      isTyping(event.target)
    )
      return;
    if (event.key.toLowerCase() === "i" || event.key === "/") {
      event.preventDefault();
      open();
    } else if (event.key.toLowerCase() === "j") {
      const direction = event.shiftKey ? -1 : 1;
      for (
        let index = current() + direction;
        items[index];
        index += direction
      ) {
        if (!items[index].exercise) continue;
        event.preventDefault();
        jump(index, 0);
        break;
      }
    }
  });
}
