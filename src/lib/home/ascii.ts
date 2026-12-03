// The boot's progress bar and the life.exe slide, drawn in blocks.

const EIGHTHS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"];

/** A bar of full blocks with an eighth-width partial, e.g. "█████▍    ". */
export function blockBar(fraction: number, width: number): string {
  const clamped = Math.min(1, Math.max(0, fraction));
  const eighths = Math.round(clamped * width * 8);
  const full = Math.floor(eighths / 8);
  const partial = EIGHTHS[eighths % 8];
  return `${"█".repeat(full)}${partial}`.padEnd(width, " ");
}

export function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface DrawRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an <img> actually paints inside its box, honouring object-fit/position. */
export function paintedRect(
  image: HTMLImageElement,
  boxWidth: number,
  boxHeight: number,
): DrawRect {
  const style = getComputedStyle(image);
  const left = Number.parseFloat(style.paddingLeft) || 0;
  const top = Number.parseFloat(style.paddingTop) || 0;
  const innerWidth =
    boxWidth - left - (Number.parseFloat(style.paddingRight) || 0);
  const innerHeight =
    boxHeight - top - (Number.parseFloat(style.paddingBottom) || 0);
  const naturalWidth = image.naturalWidth || innerWidth;
  const naturalHeight = image.naturalHeight || innerHeight;
  let width = innerWidth;
  let height = innerHeight;
  if (style.objectFit === "cover" || style.objectFit === "contain") {
    const fit = style.objectFit === "cover" ? Math.max : Math.min;
    const scale = fit(innerWidth / naturalWidth, innerHeight / naturalHeight);
    width = naturalWidth * scale;
    height = naturalHeight * scale;
  }
  const [px = "50%", py = "50%"] = style.objectPosition.split(" ");
  const fx = px.endsWith("%") ? Number.parseFloat(px) / 100 : 0.5;
  const fy = py.endsWith("%") ? Number.parseFloat(py) / 100 : 0.5;
  return {
    x: left + (innerWidth - width) * fx,
    y: top + (innerHeight - height) * fy,
    width,
    height,
  };
}

type SlideSource = HTMLImageElement | HTMLCanvasElement;

function drawable(
  element: SlideSource | null,
  width: number,
  height: number,
): { source: SlideSource; rect: DrawRect } | null {
  if (!element) return null;
  if (element instanceof HTMLImageElement) {
    if (!element.complete || !element.naturalWidth) return null;
    return { source: element, rect: paintedRect(element, width, height) };
  }
  if (!element.width || !element.height) return null;
  return { source: element, rect: { x: 0, y: 0, width, height } };
}

/**
 * Slide one picture out and the next one in. The pair is drawn through a
 * shrinking and growing grid of big pixels, coarsest halfway through. The
 * canvas covers `host` and removes itself; the returned function cancels.
 */
export function pixelSlide(
  host: HTMLElement,
  from: SlideSource | null,
  to: SlideSource | null,
  direction: 1 | -1,
  onDone: () => void,
  duration = 700,
): () => void {
  const box = host.getBoundingClientRect();
  const width = box.width;
  const height = box.height;
  const outgoing = drawable(from, width, height);
  const incoming = drawable(to, width, height);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const small = document.createElement("canvas");
  const smallCtx = small.getContext("2d");
  if (reducedMotion() || !incoming || !ctx || !smallCtx || width < 8) {
    onDone();
    return () => {};
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.className = "pixel-slide";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  host.append(canvas);
  const background = getComputedStyle(host).backgroundColor;
  const paint = (
    item: { source: SlideSource; rect: DrawRect } | null,
    dx: number,
  ): void => {
    if (!item) return;
    smallCtx.save();
    smallCtx.beginPath();
    smallCtx.rect(dx, 0, width, height);
    smallCtx.clip();
    smallCtx.drawImage(
      item.source,
      item.rect.x + dx,
      item.rect.y,
      item.rect.width,
      item.rect.height,
    );
    smallCtx.restore();
  };
  let frame = 0;
  const start = performance.now();
  const finish = (): void => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / duration);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const block = Math.max(1, Math.round(1 + 23 * Math.sin(Math.PI * t)));
    // Snap the slide to whole blocks so it moves in visible steps.
    const offset = Math.round((eased * width) / block) * block * direction;
    const cols = Math.max(1, Math.ceil(width / block));
    const rows = Math.max(1, Math.ceil(height / block));
    small.width = cols;
    small.height = rows;
    smallCtx.setTransform(cols / width, 0, 0, rows / height, 0, 0);
    smallCtx.fillStyle = background;
    smallCtx.fillRect(0, 0, width, height);
    paint(outgoing, -offset);
    paint(incoming, width * direction - offset);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, cols, rows, 0, 0, canvas.width, canvas.height);
    if (t < 1) frame = requestAnimationFrame(step);
    else {
      finish();
      onDone();
    }
  };
  frame = requestAnimationFrame(step);
  return finish;
}

/** One frame of the classic donut.c torus. */
