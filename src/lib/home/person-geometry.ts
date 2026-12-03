// Rodrigo's body, head parts and hair, built from smooth curves. Heights run
// up from the hips; -Z is the front (he faces the desk) and +Z the back,
// which is the side the boot's camera sees most.
import * as THREE from "three";

type Ring = readonly [
  height: number,
  width: number,
  depth: number,
  centreZ: number,
];

type Key = readonly [at: number, value: number];

const smooth = THREE.MathUtils.smoothstep;

/**
 * A smooth curve through keys (sorted by `at`): cubic Hermite with
 * finite-difference tangents, so uneven spacing never overshoots much.
 */
export function spline(keys: readonly Key[]): (at: number) => number {
  const last = keys.length - 1;
  const key = (i: number): Key =>
    keys[THREE.MathUtils.clamp(i, 0, last)] ?? [0, 0];
  const slope = (a: Key, b: Key): number =>
    b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]);
  return (at) => {
    if (at <= key(0)[0]) return key(0)[1];
    if (at >= key(last)[0]) return key(last)[1];
    let i = 0;
    while (i < last - 1 && at > key(i + 1)[0]) i++;
    const p0 = key(i - 1);
    const p1 = key(i);
    const p2 = key(i + 1);
    const p3 = key(i + 2);
    const span = p2[0] - p1[0];
    const t = (at - p1[0]) / span;
    const m1 = (i === 0 ? slope(p1, p2) : slope(p0, p2)) * span;
    const m2 = (i + 1 === last ? slope(p1, p2) : slope(p1, p3)) * span;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * p1[1] +
      (t3 - 2 * t2 + t) * m1 +
      (-2 * t3 + 3 * t2) * p2[1] +
      (t3 - t2) * m2
    );
  };
}

/** Rings in, many more rings out, along smooth curves through each column. */
function subdivide(rings: readonly Ring[], steps: number): Ring[] {
  if (steps <= 1 || rings.length < 3) return [...rings];
  const columns = [1, 2, 3].map((column) =>
    spline(rings.map((ring): Key => [ring[0], ring[column] ?? 0])),
  );
  const out: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const from = rings[i]?.[0] ?? 0;
    const to = rings[i + 1]?.[0] ?? from;
    for (let s = 0; s < steps; s++) {
      const h = from + ((to - from) * s) / steps;
      out.push([
        h,
        columns[0]?.(h) ?? 0,
        columns[1]?.(h) ?? 0,
        columns[2]?.(h) ?? 0,
      ]);
    }
  }
  const end = rings[rings.length - 1];
  if (end) out.push(end);
  return out;
}

/** Index a grid of `rows + 1` rings of `sides` points, closed around. */
function tube(rows: number, sides: number, faces: number[], start = 0): void {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < sides; column++) {
      const vertex = start + row * sides + column;
      const next = start + row * sides + ((column + 1) % sides);
      faces.push(
        vertex,
        next,
        vertex + sides,
        next,
        next + sides,
        vertex + sides,
      );
    }
  }
}

/** Fill both ends of a closed grid with fans. */
function capEnds(rows: number, sides: number, faces: number[]): void {
  const top = rows * sides;
  for (let i = 1; i < sides - 1; i++)
    faces.push(0, i + 1, i, top, top + i, top + i + 1);
}

export function profile(
  rings: readonly Ring[],
  sides = 40,
  steps = 1,
): THREE.BufferGeometry {
  const smoothRings = subdivide(rings, steps);
  const points: number[] = [];
  const faces: number[] = [];
  for (const [height, width, depth, centreZ] of smoothRings) {
    for (let column = 0; column < sides; column++) {
      const a = (2 * Math.PI * column) / sides;
      points.push(Math.sin(a) * width, height, centreZ + depth * Math.cos(a));
    }
  }
  tube(smoothRings.length - 1, sides, faces);
  capEnds(smoothRings.length - 1, sides, faces);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A lean, athletic torso in a fitted crew-neck T-shirt, seated: slim waist,
 * lats widening to the armpits, a trapezius that slopes from the neck down
 * to the shoulders (the deltoids are the arms' own caps), and, through the
 * cotton, a soft spine groove, the shoulder blades and the chest.
 */
export function torso(): THREE.BufferGeometry {
  const halfWidth = spline([
    [-0.05, 0.64],
    [0.2, 0.64],
    [0.5, 0.6],
    [0.9, 0.62],
    [1.3, 0.68],
    [1.6, 0.745],
    [1.85, 0.775],
    [2.0, 0.78],
    [2.1, 0.77],
    [2.18, 0.71],
    [2.26, 0.57],
    [2.33, 0.4],
    [2.39, 0.31],
    [2.43, 0.28],
  ]);
  const back = spline([
    [-0.05, 0.42],
    [0.3, 0.38],
    [0.7, 0.355],
    [1.1, 0.4],
    [1.5, 0.45],
    [1.8, 0.46],
    [2.0, 0.43],
    [2.15, 0.36],
    [2.27, 0.27],
    [2.36, 0.19],
    [2.43, 0.13],
  ]);
  const front = spline([
    [-0.05, -0.36],
    [0.3, -0.36],
    [0.7, -0.38],
    [1.1, -0.44],
    [1.45, -0.49],
    [1.7, -0.5],
    [1.9, -0.47],
    [2.05, -0.43],
    [2.2, -0.39],
    [2.32, -0.36],
    [2.43, -0.34],
  ]);
  // Rounder low down, squarer across the shoulders, round at the neck.
  const squareness = spline([
    [-0.05, 2.2],
    [1.2, 2.35],
    [1.8, 2.6],
    [2.2, 2.9],
    [2.43, 2.3],
  ]);
  const rows = 64;
  const sides = 56;
  const bottom = -0.05;
  const top = 2.43;
  const points: number[] = [];
  const faces: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const y = bottom + ((top - bottom) * row) / rows;
    const width = halfWidth(y);
    const zBack = back(y);
    const zFront = front(y);
    const centre = (zBack + zFront) / 2;
    const power = 2 / squareness(y);
    for (let column = 0; column < sides; column++) {
      const a = (2 * Math.PI * column) / sides;
      const s = Math.sin(a);
      const c = Math.cos(a);
      let x = width * Math.sign(s) * Math.abs(s) ** power;
      const reach = c >= 0 ? zBack - centre : centre - zFront;
      let z = centre + reach * Math.sign(c) * Math.abs(c) ** power;
      const backSide = Math.max(0, c);
      const frontSide = Math.max(0, -c);
      const ax = Math.abs(x);
      // The spine runs in a shallow groove between the back muscles.
      z -=
        0.018 *
        backSide *
        Math.exp(-((x / 0.085) ** 2)) *
        smooth(y, 0.3, 0.7) *
        (1 - smooth(y, 1.95, 2.2));
      // Shoulder blades, softened by the shirt.
      z +=
        0.02 *
        backSide *
        Math.exp(-(((ax - 0.34) / 0.17) ** 2 + ((y - 1.8) / 0.24) ** 2));
      // The chest.
      z -=
        0.018 *
        frontSide *
        Math.exp(-(((ax - 0.3) / 0.2) ** 2 + ((y - 1.72) / 0.2) ** 2));
      // Leaning in folds the cotton across the lower back and the sides.
      const fold =
        Math.sin(y * 34 + ax * 5) * Math.exp(-(((y - 0.55) / 0.32) ** 2));
      z += 0.006 * fold * backSide;
      x += 0.005 * fold * Math.sign(s) * Math.abs(s) ** 3;
      points.push(x, y, z);
    }
  }
  tube(rows, sides, faces);
  capEnds(rows, sides, faces);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** The crew neck's ribbed band, dipping a little at the front. */
export function crewNeck(): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 32; i++) {
    const a = (2 * Math.PI * i) / 32;
    const frontness = Math.max(0, -Math.cos(a));
    points.push(
      new THREE.Vector3(
        0.295 * Math.sin(a),
        2.405 - 0.075 * frontness ** 1.6,
        -0.11 + 0.255 * Math.cos(a) - 0.02 * frontness,
      ),
    );
  }
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points, true),
    64,
    0.02,
    6,
    true,
  );
}

/**
 * An ear: the outer rim (helix) stands proud, the bowl (concha) sinks in
 * front of the canal, and the lobe hangs below. Local +X faces away from
 * the head, +Y up, +Z towards the back.
 */
export function ear(): THREE.BufferGeometry {
  const around = 28;
  const across = 8;
  const points: number[] = [];
  const faces: number[] = [];
  const surface = (r: number, angle: number, outer: boolean): void => {
    const up = Math.sin(angle);
    const back = Math.cos(angle);
    // Taller than deep; the lower half narrows into the lobe.
    const height = up > 0 ? 0.122 : 0.118;
    const depth = (up > 0 ? 0.072 : 0.052) * (1 - 0.25 * Math.max(0, -back));
    const rim = smooth(r, 0.62, 0.92) * (1 - smooth(r, 0.97, 1));
    const bowl = (1 - smooth(r, 0.15, 0.6)) * smooth(back, -0.6, 0.4);
    const lobe = Math.max(0, -up) * (1 - smooth(r, 0.5, 1));
    const x = outer
      ? 0.012 + 0.022 * rim - 0.01 * bowl + 0.008 * lobe
      : -0.004 - 0.012 * (1 - r * r);
    points.push(x, height * r * up, depth * r * back + 0.012 * r * up);
  };
  for (const outer of [true, false]) {
    for (let i = 0; i <= across; i++) {
      const r = Math.max(0.02, i / across);
      for (let j = 0; j < around; j++)
        surface(r, (2 * Math.PI * j) / around, outer);
    }
  }
  const half = (across + 1) * around;
  tube(across, around, faces);
  // The back side faces the other way.
  for (let row = 0; row < across; row++) {
    for (let column = 0; column < around; column++) {
      const vertex = half + row * around + column;
      const next = half + row * around + ((column + 1) % around);
      faces.push(
        vertex,
        vertex + around,
        next,
        next,
        vertex + around,
        next + around,
      );
    }
  }
  // Join the two sides along the edge.
  const edge = across * around;
  for (let column = 0; column < around; column++) {
    const next = (column + 1) % around;
    faces.push(
      edge + column,
      edge + next,
      half + edge + column,
      edge + next,
      half + edge + next,
      half + edge + column,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

const HAIR_DARK = new THREE.Color(0x1d1511);
const HAIR_LIGHT = new THREE.Color(0x4a3527);
/** Bare skin (SKIN in boot-person.ts): the fade ends in it. */
const SCALP = new THREE.Color(0xc48c69);

/** Deterministic noise in [-1, 1], so every visit sees the same hair. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
}

/**
 * Where the scalp shell is, for a direction from the crown (`b` from the
 * top, `a` around, 0 at the back): the hair's base surface.
 */
function scalp(a: number, b: number, lift: number, out: THREE.Vector3): void {
  const back = Math.cos(a);
  const side = Math.sin(a);
  const s = Math.sin(b);
  out.set(
    (0.4 + lift) * side * s,
    0.08 + (0.505 + lift) * Math.cos(b),
    0.022 + (0.45 + lift) * back * s,
  );
}

/** How far down from the crown the hairline is, around the head. */
function hairEdge(a: number): number {
  const back = Math.cos(a);
  const sideburn = Math.exp(-(((back + 0.36) / 0.13) ** 2)) * 0.18;
  return 1.56 + 0.6 * back + sideburn + 0.018 * Math.sin(a * 15);
}

/** The shell's thickness: close at the hairline, fuller towards the crown. */
function hairLift(a: number, b: number): number {
  const t = 1 - b / hairEdge(a);
  return 0.045 * smooth(t, 0.08, 0.6);
}

/**
 * Short tapered sides and nape, one surface over the scalp, thicker on top
 * where the curls sit and fading into skin at the hairline.
 */
export function hairShell(): THREE.BufferGeometry {
  const sides = 72;
  const rows = 26;
  const points: number[] = [];
  const faces: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  const at = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    for (let col = 0; col < sides; col++) {
      const a = (col / sides) * Math.PI * 2;
      const b = (1 - t) * hairEdge(a) + t * 0.001;
      const top = smooth(t, 0.05, 0.6);
      const grain = hash(col * 13 + row * 7);
      // Sits on the skin at the hairline, so the taper has no step.
      scalp(a, b, hairLift(a, b) + 0.003 * smooth(t, 0, 0.1) * (1 + grain), at);
      points.push(at.x, at.y, at.z);
      color.copy(HAIR_DARK).lerp(HAIR_LIGHT, 0.12 + 0.18 * top + 0.06 * grain);
      // A skin fade: the colour thins out over the lowest band.
      const fade = (1 - smooth(t, 0, 0.15)) ** 1.5;
      color.lerp(SCALP, fade);
      colors.push(color.r, color.g, color.b);
    }
  }
  tube(rows, sides, faces);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(points, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** One loose coil of hair, rising from its root along +Y and tightening. */
class Coil extends THREE.Curve<THREE.Vector3> {
  // three's types keep Curve's constructor protected.
  public constructor() {
    super();
  }

  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const turn = t * Math.PI * 2 * 1.4;
    const radius = 0.036 * (1 - 0.4 * t);
    return target.set(
      radius * Math.cos(turn) - 0.036,
      0.095 * t + 0.014 * Math.sin(turn * 0.5),
      radius * Math.sin(turn),
    );
  }
}

/**
 * Dark curls packed over the crown, fuller on top and at the front where
 * they fall towards the forehead, and short over the tapered sides.
 */
export function curls(material: THREE.Material): THREE.InstancedMesh {
  // About 60k triangles; they cast no shadow, the shell under them does.
  const count = 640;
  const coil = new THREE.TubeGeometry(new Coil(), 12, 0.016, 4, false);
  // Darker at the root, catching light at the tip.
  const position = coil.getAttribute("position");
  const shades: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const shade = 0.72 + 0.28 * smooth(position.getY(i), 0, 0.07);
    shades.push(shade, shade, shade);
  }
  coil.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  const mesh = new THREE.InstancedMesh(coil, material, count);
  const pose = new THREE.Object3D();
  const root = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const lean = new THREE.Vector3();
  const color = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    // A golden-angle spiral covers the cap evenly.
    const a = i * 2.399963 + 0.3 * hash(i);
    const back = Math.cos(a);
    // How far down from the crown curls reach: lowest at the front fringe,
    // higher over the short sides.
    const reach =
      1.02 +
      0.24 * Math.max(0, -back) ** 1.5 +
      0.42 * Math.max(0, back) ** 1.2 -
      0.2 * Math.abs(Math.sin(a));
    const b = reach * Math.sqrt((i + 0.5) / count) + 0.02 * hash(i + 7);
    scalp(a, b, hairLift(a, b), root);
    scalp(a, b, 0.5, normal);
    normal.sub(root).normalize();
    // Curls lean back over the crown and forward at the fringe.
    lean
      .set(0.25 * hash(i + 3), 0, back > -0.3 ? 0.35 : -0.45)
      .add(normal)
      .normalize();
    pose.position.copy(root).addScaledVector(normal, -0.012);
    pose.quaternion.setFromUnitVectors(up, lean);
    pose.quaternion.multiply(tilt.setFromAxisAngle(up, Math.PI * hash(i + 11)));
    const size =
      (0.85 + 0.3 * hash(i + 5)) * (1 - 0.4 * smooth(b / reach, 0.6, 1));
    pose.scale.set(size * 1.1, size, size * 1.1);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(
      i,
      color
        .copy(HAIR_DARK)
        .lerp(HAIR_LIGHT, 0.25 + 0.35 * Math.abs(hash(i + 9))),
    );
  }
  return mesh;
}
