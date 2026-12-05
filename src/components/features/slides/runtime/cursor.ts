import type { Camera, Point } from "./camera";

// The speaker view's pointer, shown on the presenting screen. It chases the
// pointer on a spring, so it keeps some momentum, overshoots a touch when it
// stops and leans into the way it moves. It follows the slide (its target is
// a world point), fades when the pointer leaves the preview or rests, and
// hides for the laser, which draws its own trail.

const SVG_NS = "http://www.w3.org/2000/svg";
/** Lucide's mouse-pointer-2; its tip is at (4, 4) on the 24px grid. */
const ARROW =
  "M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z";
/** Spring stiffness and damping: a little under critical, so it settles with one small overshoot. */
const STIFFNESS = 420;
const DAMPING = 28;
const LEAN_STIFFNESS = 300;
const LEAN_DAMPING = 20;
/** Degrees of lean per px/s of sideways speed, and the most it leans. */
const LEAN = 0.028;
const MAX_LEAN = 24;
const REST_MS = 3000;

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

export class RemoteCursor {
  private readonly element: HTMLElement;
  private readonly camera: Camera;
  private readonly still = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private target: Point | null = null;
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private lean = 0;
  private leanSpeed = 0;
  private frame = 0;
  private last = 0;
  private restTimer = 0;

  constructor(viewport: HTMLElement, camera: Camera) {
    this.camera = camera;
    this.element = document.createElement("div");
    this.element.className = "remote-cursor";
    this.element.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", ARROW);
    svg.append(path);
    this.element.append(svg);
    viewport.append(this.element);
  }

  /** Colours the arrow like the ink and hides it for the laser. */
  style(tool: string, color: string): void {
    this.element.dataset.tool = tool;
    this.element.dataset.color = tool === "interact" ? "ink" : color;
  }

  /** Where the speaker's pointer is now, in world coordinates. */
  moveTo(point: Point): void {
    const shown = this.element.hasAttribute("data-on");
    this.target = point;
    if (!shown) {
      // Appear where the pointer is, not sliding in from the last spot.
      const screen = this.screen(point);
      this.x = screen.x;
      this.y = screen.y;
      this.vx = 0;
      this.vy = 0;
      this.lean = 0;
      this.leanSpeed = 0;
      this.element.setAttribute("data-on", "");
    }
    window.clearTimeout(this.restTimer);
    this.restTimer = window.setTimeout(() => this.hide(), REST_MS);
    this.run();
  }

  /** The camera moved: chase the target's new place on screen. */
  follow(): void {
    if (this.element.hasAttribute("data-on")) this.run();
  }

  private run(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.tick(now));
  }

  hide(): void {
    window.clearTimeout(this.restTimer);
    this.element.removeAttribute("data-on");
  }

  private screen(point: Point): Point {
    const { x, y, z } = this.camera.view;
    return { x: point.x * z + x, y: point.y * z + y };
  }

  private tick(now: number): void {
    this.frame = 0;
    if (!this.target) return;
    // Long gaps (a hidden tab) would make the spring jump; cap the step.
    const dt = Math.min(now - this.last, 32) / 1000;
    this.last = now;
    const goal = this.screen(this.target);
    if (this.still.matches) {
      this.x = goal.x;
      this.y = goal.y;
      this.vx = 0;
      this.vy = 0;
      this.lean = 0;
    } else {
      this.vx += (STIFFNESS * (goal.x - this.x) - DAMPING * this.vx) * dt;
      this.vy += (STIFFNESS * (goal.y - this.y) - DAMPING * this.vy) * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const leanGoal = clamp(this.vx * LEAN, MAX_LEAN);
      this.leanSpeed +=
        (LEAN_STIFFNESS * (leanGoal - this.lean) -
          LEAN_DAMPING * this.leanSpeed) *
        dt;
      this.lean += this.leanSpeed * dt;
    }
    const speed = Math.hypot(this.vx, this.vy);
    // A slight stretch with speed, so fast moves read as a throw.
    const stretch = 1 + Math.min(speed / 9000, 0.1);
    this.element.style.transform = `translate(${this.x}px, ${this.y}px) rotate(${this.lean}deg) scale(${stretch})`;
    const settled =
      Math.hypot(goal.x - this.x, goal.y - this.y) < 0.2 &&
      speed < 2 &&
      Math.abs(this.lean) < 0.1 &&
      Math.abs(this.leanSpeed) < 1;
    if (!settled) this.frame = requestAnimationFrame((time) => this.tick(time));
  }
}
