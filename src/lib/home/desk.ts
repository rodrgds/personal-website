// Desk mode: pinch out on any page and the camera leaves the screen. The page
// stays live on the monitor (a same-origin iframe through CSS3DRenderer, as
// in the boot), so it can be clicked, scrolled and typed into, and only the
// glass takes input. Rodrigo mirrors the visitor: keys go down under his
// fingers as they type, and his right hand moves the mouse as the pointer
// moves and clicks with it. Pinching back in (or [focus]) flies into the
// glass until the page is 1:1 and hands over to the real page, at the URL and
// scroll the visitor reached.
//
// Zoom levels (`zoom`): 0 is the page itself at 1:1, 1 the whole monitor,
// face on (where leaving the screen lands, and big enough to use the page),
// 2 over his right shoulder with the keyboard and the mouse, 3 the room.
import * as THREE from "three";
import {
  CSS3DObject,
  CSS3DRenderer,
} from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { navigate } from "astro:transitions/client";
import { SceneResolution } from "./scene-resolution";
import {
  SCREEN_H,
  SCREEN_W,
  SCREEN_Y,
  SCREEN_Z,
  VOID,
  buildRoom,
} from "./boot-room";
import { glassTexture } from "./boot-stage";

const FOV = 34;
/** Where the visitor lands after leaving the screen. */
const REST = 1;
const MAX_ZOOM = 3;
/** Below this, the page is laid out at the window's size, not the glass's. */
const WINDOW_LAYOUT_BELOW = 0.3;
const KEY_TRAVEL = 0.014;
const KEY_HOLD_MS = 70;

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

const pose = (
  pos: [number, number, number],
  look: [number, number, number],
): Pose => ({
  pos: new THREE.Vector3(...pos),
  look: new THREE.Vector3(...look),
});

/** The shots for zoom 1, 2 and 3; zoom 0 depends on the window (layout()). */
const SHOTS: Pose[] = [
  // The monitor, face on, from just in front of his head.
  pose([0, 1.68, 2.1], [0, 1.6, SCREEN_Z]),
  // Over his right shoulder: the screen, the keyboard, the mouse hand.
  pose([2.2, 3.3, 5.4], [0.6, 0.8, 0.6]),
  // The room, from behind and to his right.
  pose([4.4, 4.6, 11.5], [0.2, 1.4, 0.4]),
];
/**
 * Between the monitor and the shoulder the camera swings out and up, so it
 * goes round his head rather than through it.
 */
const SWING = new THREE.Vector3(0.3, 0.3, 0);

/** Physical keys (KeyboardEvent.code) to the room's keys. */
const NAMED_KEYS = new Map<string, string>([
  ["Minus", "-"],
  ["Equal", "="],
  ["BracketLeft", "["],
  ["BracketRight", "]"],
  ["Backslash", "\\"],
  ["Semicolon", ";"],
  ["Quote", "'"],
  ["Comma", ","],
  ["Period", "."],
  ["Slash", "/"],
  ["Backquote", "`"],
  ["Space", " "],
  ["Enter", "Enter"],
  ["NumpadEnter", "Enter"],
  ["Backspace", "Backspace"],
  ["Tab", "Tab"],
  ["ShiftLeft", "Shift"],
  ["ShiftRight", "Shift"],
  ["CapsLock", "CapsLock"],
  ["MetaLeft", "Meta"],
  ["MetaRight", "Meta"],
  ["AltLeft", "Alt"],
  ["AltRight", "Alt"],
]);

function keyName(code: string): string | null {
  if (code.startsWith("Key")) return code.slice(3).toLowerCase();
  if (code.startsWith("Digit")) return code.slice(5);
  return NAMED_KEYS.get(code) ?? null;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp = THREE.MathUtils.clamp;
/** Exponential ease that reaches ~95% in 3/rate seconds, at any frame rate. */
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Safari's pinch: GestureEvent, which is not in the DOM typings. */
interface GestureLike extends Event {
  scale: number;
}

function isGesture(event: Event): event is GestureLike {
  return "scale" in event;
}

// Events from the page on the screen come from the iframe's own window, so
// `instanceof PointerEvent` (this window's class) is false for them.
function isPointer(event: Event): event is PointerEvent {
  return "pointerType" in event && "clientX" in event;
}

function isKey(event: Event): event is KeyboardEvent {
  return "code" in event && "key" in event;
}

function isWheel(event: Event): event is WheelEvent {
  return "deltaY" in event && "ctrlKey" in event;
}

export interface Desk {
  /** A pinch step: positive zooms out (deltaY of a ctrl+wheel). */
  zoom(delta: number): void;
  /** Fly back into the glass and hand over to the real page. */
  focus(): Promise<void>;
}

let current: Desk | null = null;

/** Open desk mode, or return the one already open. */
export async function openDesk(): Promise<Desk | null> {
  if (current) return current;
  const root = document.documentElement;
  if (document.querySelector(".boot-stage")) return null;
  root.classList.add("inception-loading");
  try {
    current = await build();
  } finally {
    root.classList.remove("inception-loading");
  }
  return current;
}

async function build(): Promise<Desk | null> {
  const root = document.documentElement;
  const accent =
    getComputedStyle(root).getPropertyValue("--accent").trim() || "#da702c";

  const container = document.createElement("div");
  container.className = "boot-stage desk-stage";
  container.style.visibility = "hidden";
  container.setAttribute("role", "dialog");
  container.setAttribute(
    "aria-label",
    "The page on Rodrigo's monitor. Pinch in or press focus to go back.",
  );
  document.body.append(container);

  const css = new CSS3DRenderer();
  css.domElement.className = "boot-stage-css";
  container.append(css.domElement);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const resolution = new SceneResolution();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.setClearColor(new THREE.Color(VOID), 1);
  renderer.domElement.className = "boot-stage-gl";
  container.append(renderer.domElement);

  const focusButton = document.createElement("button");
  focusButton.type = "button";
  focusButton.className = "inception-kick desk-focus";
  focusButton.textContent = "focus";
  focusButton.title = "Back into the page (Esc, or pinch in)";
  const hint = document.createElement("p");
  hint.className = "desk-hint";
  hint.textContent = "pinch to move · esc to go back in";
  container.append(focusButton, hint);

  // Start loading the live page right away so it fetches and parses in
  // parallel with building the 3D room.
  const startUrl = location.href;
  const startScroll = window.scrollY;
  const page = document.createElement("iframe");
  page.className = "boot-page desk-page";
  page.title = "rgo.pt on the monitor";
  page.src = startUrl;
  const pageObject = new CSS3DObject(page);
  const cssScene = new THREE.Scene();
  cssScene.add(pageObject);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 80);
  /** zoom 0: one CSS pixel of the page on one pixel of the window. */
  const inside: Pose = pose(
    [0, SCREEN_Y, SCREEN_Z + 2],
    [0, SCREEN_Y, SCREEN_Z],
  );
  /** zoom 1: always behind `inside` even on narrow windows, so opening never zooms in. */
  const monitorShot: Pose = pose(
    [SHOTS[0].pos.x, SHOTS[0].pos.y, SHOTS[0].pos.z],
    [SHOTS[0].look.x, SHOTS[0].look.y, SHOTS[0].look.z],
  );
  let windowLayout = true;

  const layout = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      resolution.pixelRatio(width, height, window.devicePixelRatio),
    );
    renderer.setSize(width, height);
    css.setSize(width, height);
    // The page covers the glass at the window's size (top-aligned, its
    // edges hidden by the case), or, away from the glass, is laid out at the
    // glass's shape so all of it can be used.
    const scale = Math.max(SCREEN_W / width, SCREEN_H / height);
    const pageWidth = windowLayout
      ? width
      : Math.min(width, (height * SCREEN_W) / SCREEN_H);
    const pageHeight = windowLayout
      ? height
      : Math.min(height, (width * SCREEN_H) / SCREEN_W);
    page.style.width = `${pageWidth}px`;
    page.style.height = `${pageHeight}px`;
    pageObject.scale.setScalar(scale);
    const top = SCREEN_Y + SCREEN_H / 2;
    pageObject.position.set(
      0,
      top - (pageHeight * scale) / 2,
      SCREEN_Z - 0.0005,
    );
    // The 1:1 shot of the window-sized page.
    const centreY = top - (height * scale) / 2;
    const distance =
      (height * scale) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    inside.pos.set(0, centreY, SCREEN_Z + distance);
    inside.look.set(0, centreY, SCREEN_Z);
    monitorShot.pos.set(
      SHOTS[0].pos.x,
      SHOTS[0].pos.y,
      Math.max(SHOTS[0].pos.z, inside.pos.z + 0.6),
    );
  };
  layout();
  camera.position.copy(inside.pos);
  camera.lookAt(inside.look);
  // The first CSS render puts the iframe in the document, starting its load
  // immediately while buildRoom() runs.
  css.render(cssScene, camera);

  let pageShown = false;
  let resolveReady = (): void => {};
  const pageReady = new Promise<void>((resolve) => {
    resolveReady = resolve;
  });
  const syncStartScroll = (): void => {
    const view = page.contentWindow;
    if (!view || pageShown) return;
    view.scrollTo(0, startScroll);
  };
  page.addEventListener(
    "desk-ready",
    () => {
      syncStartScroll();
      resolveReady();
    },
    { once: true },
  );
  page.addEventListener(
    "load",
    () => {
      syncStartScroll();
      resolveReady();
    },
    { once: true },
  );

  // The room with the computer on.
  const room = await buildRoom(accent);
  const { scene } = room;
  scene.fog = new THREE.Fog(new THREE.Color(VOID), 8, 18);
  for (const led of room.powerLeds) {
    led.color.set(0x8fd14f);
    led.emissive.set(0x5fbf2a);
    led.emissiveIntensity = 1.6;
  }
  room.turbo.color.set(0xffffff);
  room.glow.intensity = 0.45;

  // The glass: a hole the page shows through, and the tube's sheen on top.
  const hole = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_W + 0.03, SCREEN_H + 0.03),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      opacity: 0,
      transparent: true,
      blending: THREE.NoBlending,
    }),
  );
  hole.position.set(0, SCREEN_Y, SCREEN_Z);
  hole.renderOrder = 1;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
    new THREE.MeshBasicMaterial({
      map: glassTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    }),
  );
  glass.position.set(0, SCREEN_Y, SCREEN_Z + 0.004);
  glass.renderOrder = 2;
  scene.add(hole, glass);

  const shotAt = (zoom: number, out: Pose): void => {
    const z = clamp(zoom, 0, MAX_ZOOM);
    const index = Math.min(MAX_ZOOM - 1, Math.floor(z));
    const from =
      index === 0
        ? inside
        : index === 1
          ? monitorShot
          : (SHOTS[index - 1] ?? inside);
    const to = index === 0 ? monitorShot : (SHOTS[index] ?? inside);
    const t = smooth(z - index);
    out.pos.lerpVectors(from.pos, to.pos, t);
    if (index === 1) out.pos.addScaledVector(SWING, Math.sin(Math.PI * t));
    out.look.lerpVectors(from.look, to.look, t);
  };

  // State.
  let zoom = 0;
  let zoomGoal = 0;
  let glide: {
    from: number;
    to: number;
    start: number;
    ms: number;
    curve: "out" | "inOut";
  } | null = null;
  let lastPinch = 0;
  let lastDelta = 0;
  let closing = false;
  let disposed = false;
  let frame = 0;
  let last = 0;
  const shot = pose([0, 0, 0], [0, 0, 0]);
  const pressed = new Map<THREE.Object3D, number>();
  const mouse = { x: 0, z: 0, goalX: 0, goalZ: 0, down: false };
  const button = new THREE.Vector3();
  const keyAt = new THREE.Vector3();
  let typedAt = -1e9;
  let mouseActive = false;

  const press = (code: string): void => {
    const name = keyName(code);
    const key = name ? room.keys.get(name) : undefined;
    if (!key) return;
    const now = performance.now();
    pressed.set(key, now + KEY_HOLD_MS);
    key.getWorldPosition(keyAt);
    // Typing takes the right hand off the mouse until the pointer moves.
    typedAt = now;
    mouseActive = false;
    room.person.holdMouse(null);
    room.person.tap(keyAt, now);
  };

  const render = (now: number): void => {
    frame = requestAnimationFrame(render);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    if (document.hidden) {
      resolution.update(now, true);
      return;
    }
    if (resolution.update(now, false)) layout();
    if (glide) {
      const t = clamp((now - glide.start) / glide.ms, 0, 1);
      const k =
        glide.curve === "out"
          ? 1 - (1 - t) ** 3
          : t < 0.5
            ? 4 * t ** 3
            : 1 - (-2 * t + 2) ** 3 / 2;
      zoom = zoomGoal = glide.from + (glide.to - glide.from) * k;
      if (t >= 1) glide = null;
    } else {
      zoom += (zoomGoal - zoom) * ease(22, dt);
    }
    // Lay the page out at the glass's shape once away from the 1:1 shot.
    const wantWindow = zoom < WINDOW_LAYOUT_BELOW;
    if (wantWindow !== windowLayout) {
      windowLayout = wantWindow;
      layout();
    }
    shotAt(zoom, shot);
    camera.position.copy(shot.pos);
    camera.lookAt(shot.look);
    // The room fades in as the camera leaves the glass.
    renderer.domElement.style.opacity = String(
      clamp(zoom / 0.4, 0, 1).toFixed(3),
    );
    // The mouse slides after the pointer; his hand rides on it.
    mouse.x += (mouse.goalX - mouse.x) * ease(18, dt);
    mouse.z += (mouse.goalZ - mouse.z) * ease(18, dt);
    room.moveMouse(mouse.x, mouse.z, mouse.down);
    if (now - typedAt > 250 && mouseActive)
      room.person.holdMouse(room.mouseButton(button));
    room.person.update(now);
    for (const [key, until] of pressed) {
      const base = Number(key.userData.baseY);
      const down = now < until;
      const target = down ? base - KEY_TRAVEL : base;
      key.position.y += (target - key.position.y) * ease(down ? 60 : 25, dt);
      if (!down && Math.abs(key.position.y - base) < 0.0005) {
        key.position.y = base;
        pressed.delete(key);
      }
    }
    renderer.render(scene, camera);
    css.render(cssScene, camera);
  };

  // Input from the page on the screen, and from this window.
  const onPointerMove = (event: PointerEvent): void => {
    const view = page.contentWindow;
    if (!view) return;
    mouse.goalX = clamp((event.clientX / view.innerWidth) * 2 - 1, -1, 1);
    mouse.goalZ = clamp((event.clientY / view.innerHeight) * 2 - 1, -1, 1);
    mouseActive = true;
  };
  const onPointerDown = (event: PointerEvent): void => {
    onPointerMove(event);
    mouse.down = true;
    room.person.holdMouse(room.mouseButton(button));
    room.person.click(performance.now());
  };
  const onPointerUp = (): void => {
    mouse.down = false;
  };
  /** Esc goes back in, unless the page on the screen is using it. */
  const escapeIsFree = (): boolean => {
    const inner = page.contentDocument;
    if (!inner) return true;
    return !(
      inner.documentElement.dataset.ttyShown ||
      inner.querySelector("dialog[open], .vim-hints")
    );
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && escapeIsFree()) {
      event.preventDefault();
      void focus();
      return;
    }
    if (!event.repeat) press(event.code);
  };
  /** Keys typed while the outer page has focus still belong to the screen. */
  const onOuterKey = (event: KeyboardEvent): void => {
    if (event.target === focusButton && /^(Enter| )$/.test(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    onKey(event);
    page.contentWindow?.focus();
  };
  const settle = (): void => {
    if (closing || glide || performance.now() - lastPinch < 140) return;
    // Only pinching back in past the midpoint returns to the page; pinching
    // out always settles at least onto the monitor.
    if (lastDelta < 0 && zoomGoal < 0.45) void focus();
    else if (zoomGoal < REST) zoomGoal = REST;
  };
  let settleTimer = 0;
  const zoomBy = (delta: number): void => {
    if (closing) return;
    lastPinch = performance.now();
    lastDelta = delta;
    if (glide) {
      // Continuing to pinch out during the opening pull-back pushes straight
      // past the monitor instead of cancelling it near zoom 0.
      const base = delta > 0 ? Math.max(zoom, glide.to) : zoom;
      glide = null;
      zoomGoal = clamp(base + delta, 0, MAX_ZOOM);
    } else {
      zoomGoal = clamp(zoomGoal + delta, 0, MAX_ZOOM);
    }
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settle, 160);
  };
  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    zoomBy(event.deltaY * 0.024);
  };
  let gestureScale = 1;
  const onGestureStart = (event: Event): void => {
    event.preventDefault();
    gestureScale = isGesture(event) ? event.scale : 1;
  };
  const onGestureChange = (event: Event): void => {
    event.preventDefault();
    if (!isGesture(event)) return;
    zoomBy((gestureScale - event.scale) * 3.8);
    gestureScale = event.scale;
  };

  type Listen = [EventTarget, string, EventListener, AddEventListenerOptions];
  const bindings = (target: Window): Listen[] => [
    [
      target,
      "pointermove",
      (e) => isPointer(e) && onPointerMove(e),
      { passive: true },
    ],
    [
      target,
      "pointerdown",
      (e) => isPointer(e) && onPointerDown(e),
      { passive: true },
    ],
    [target, "pointerup", onPointerUp, { passive: true }],
    [target, "keydown", (e) => isKey(e) && onKey(e), {}],
    [target, "wheel", (e) => isWheel(e) && onWheel(e), { passive: false }],
    [target, "gesturestart", onGestureStart, { passive: false }],
    [target, "gesturechange", onGestureChange, { passive: false }],
  ];
  let inner: Listen[] = [];
  const unbindInner = (): void => {
    for (const [target, type, listener, options] of inner)
      target.removeEventListener(type, listener, options);
    inner = [];
  };
  // Every document the iframe loads gets the same listeners.
  const bindInner = (): void => {
    unbindInner();
    const view = page.contentWindow;
    if (!view) return;
    inner = bindings(view);
    for (const [target, type, listener, options] of inner)
      target.addEventListener(type, listener, options);
  };
  const outer: Listen[] = [
    [window, "keydown", (e) => isKey(e) && onOuterKey(e), { capture: true }],
    [container, "wheel", (e) => isWheel(e) && onWheel(e), { passive: false }],
    [container, "gesturestart", onGestureStart, { passive: false }],
    [container, "gesturechange", onGestureChange, { passive: false }],
    [window, "resize", layout, {}],
  ];

  page.addEventListener("load", bindInner);

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(settleTimer);
    page.removeEventListener("load", bindInner);
    unbindInner();
    for (const [target, type, listener, options] of outer)
      target.removeEventListener(type, listener, options);
    room.dispose();
    hole.geometry.dispose();
    glass.geometry.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    container.remove();
    root.style.removeProperty("overflow");
    delete root.dataset.desk;
    current = null;
  };

  const glideTo = (
    to: number,
    ms: number,
    curve: "out" | "inOut" = "out",
  ): Promise<void> =>
    new Promise((resolve) => {
      glide = { from: zoom, to, start: performance.now(), ms, curve };
      const check = (): void => {
        if (disposed || !glide) resolve();
        else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });

  const focus = async (): Promise<void> => {
    if (closing) return;
    closing = true;
    const view = page.contentWindow;
    await glideTo(0, 340 + 180 * Math.min(1, zoom), "out");
    // The page the visitor reached, where they left it.
    const url = view?.location.href ?? startUrl;
    const scroll = view?.scrollY ?? startScroll;
    dispose();
    if (url !== location.href) {
      document.addEventListener(
        "astro:page-load",
        () => window.scrollTo({ top: scroll, behavior: "instant" }),
        { once: true },
      );
      await navigate(url);
    } else {
      window.scrollTo({ top: scroll, behavior: "instant" });
    }
  };
  focusButton.addEventListener("click", () => void focus());

  // Compile every shader while the page finishes loading, then show the stage
  // at 1:1 over the real page and pull back briskly to the desk.
  await Promise.all([
    renderer.compileAsync(scene, camera).catch(() => undefined),
    Promise.race([pageReady, new Promise((r) => window.setTimeout(r, 2000))]),
  ]);
  if (disposed) return null;
  syncStartScroll();
  bindInner();
  for (const [target, type, listener, options] of outer)
    target.addEventListener(type, listener, options);
  root.style.overflow = "hidden";
  root.dataset.desk = "on";
  pageShown = true;
  frame = requestAnimationFrame(render);
  container.style.visibility = "visible";
  page.contentWindow?.focus();
  void glideTo(REST, 520, "out");

  return {
    zoom: zoomBy,
    focus,
  };
}
