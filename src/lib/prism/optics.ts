/**
 * Real light through the glass prism. A thin beam is traced through the same solid the shader draws:
 * Snell's law bends it at every face, the Fresnel equations share it between the part that leaves
 * and the part that reflects, and past the critical angle all of it stays inside.
 *
 * One thing is not to scale. Real glass spreads the colours by a few degrees, so DISPERSION is
 * raised until the rainbow fills the page.
 */

export type Vec3 = [number, number, number];

/** The solid, in units of half the canvas. The shader is built from the same two numbers. */
export const FACE = 0.335;
export const HALF_LENGTH = 0.34;

const S = Math.sqrt(3) / 2;
const PLANES: Array<{ normal: Vec3; distance: number }> = [
  { normal: [0, -1, 0], distance: FACE },
  { normal: [S, 0.5, 0], distance: FACE },
  { normal: [-S, 0.5, 0], distance: FACE },
  { normal: [0, 0, 1], distance: HALF_LENGTH },
  { normal: [0, 0, -1], distance: HALF_LENGTH },
];

/** Limits of red, amber, green, blue and violet light, in micrometres. */
const BANDS = [0.7, 0.625, 0.575, 0.5, 0.45, 0.4];
const BASE_INDEX = 1.086;
const DISPERSION = 0.095;

/** Cauchy's equation: short waves are slowed more, so violet bends more than red. */
export function refractiveIndex(wavelength: number): number {
  return BASE_INDEX + DISPERSION / wavelength ** 2;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (o: Vec3, d: Vec3, t: number): Vec3 => [
  o[0] + d[0] * t,
  o[1] + d[1] * t,
  o[2] + d[2] * t,
];

/** The matrix is stored by columns, as WebGL wants it. */
const toWorld = (m: ArrayLike<number>, p: Vec3): Vec3 => [
  m[0] * p[0] + m[3] * p[1] + m[6] * p[2],
  m[1] * p[0] + m[4] * p[1] + m[7] * p[2],
  m[2] * p[0] + m[5] * p[1] + m[8] * p[2],
];
const toLocal = (m: ArrayLike<number>, p: Vec3): Vec3 => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
  m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
  m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
];

/**
 * Meets a surface whose normal points back at the light. `ratio` is the index on this side over the
 * index on the far side. `bent` is null when all of the light reflects.
 */
export function meetSurface(d: Vec3, normal: Vec3, ratio: number) {
  const cosIn = -dot(d, normal);
  const mirrored = along(d, normal, 2 * cosIn);
  const sinOut2 = ratio * ratio * (1 - cosIn * cosIn);
  if (sinOut2 >= 1) return { mirrored, bent: null, reflected: 1 };
  const cosOut = Math.sqrt(1 - sinOut2);
  const bent = along([d[0] * ratio, d[1] * ratio, d[2] * ratio], normal, ratio * cosIn - cosOut);
  // Fresnel, averaged over both polarisations.
  const s = (ratio * cosIn - cosOut) / (ratio * cosIn + cosOut);
  const p = (cosIn - ratio * cosOut) / (cosIn + ratio * cosOut);
  return { mirrored, bent, reflected: (s * s + p * p) / 2 };
}

export interface Leg {
  /** The faces met so far. Rays with the same path form one beam. */
  path: string;
  from: Vec3;
  /** Where it meets the next face, or null when it has left the glass. */
  to: Vec3 | null;
  direction: Vec3;
  /** Share of the incoming light. */
  light: number;
  /** For light that has left: did it leave through a face that looks at the viewer? */
  front: boolean;
}

const FAINTEST = 0.02;
const MOST_BOUNCES = 5;

/** Follows one ray of one wavelength until the light is spent. Everything is in page space. */
export function traceRay(
  rotation: ArrayLike<number>,
  origin: Vec3,
  direction: Vec3,
  index: number
): Leg[] {
  const o = toLocal(rotation, origin);
  let d = toLocal(rotation, direction);
  let near = -Infinity;
  let far = Infinity;
  let entry = -1;
  PLANES.forEach(({ normal, distance }, i) => {
    const facing = dot(normal, d);
    const gap = distance - dot(normal, o);
    if (Math.abs(facing) < 1e-9) {
      if (gap < 0) far = -Infinity;
    } else if (facing < 0) {
      if (gap / facing > near) [near, entry] = [gap / facing, i];
    } else {
      far = Math.min(far, gap / facing);
    }
  });
  if (entry < 0 || near >= far) return [];

  const first = meetSurface(d, PLANES[entry].normal, 1 / index);
  if (!first.bent) return [];
  const legs: Leg[] = [];
  let at = along(o, d, near);
  let light = 1 - first.reflected;
  let path = String(entry);
  d = first.bent;

  for (let bounce = 0; bounce < MOST_BOUNCES && light > FAINTEST; bounce++) {
    let reach = Infinity;
    let face = -1;
    PLANES.forEach(({ normal, distance }, i) => {
      const facing = dot(normal, d);
      if (facing < 1e-9) return;
      const t = (distance - dot(normal, at)) / facing;
      if (t < reach) [reach, face] = [t, i];
    });
    const next = along(at, d, reach);
    legs.push({
      path,
      from: toWorld(rotation, at),
      to: toWorld(rotation, next),
      direction: toWorld(rotation, d),
      light,
      front: false,
    });
    const { normal } = PLANES[face];
    const hit = meetSurface(d, [-normal[0], -normal[1], -normal[2]], index);
    path += face;
    const out = light * (1 - hit.reflected);
    if (hit.bent && out > FAINTEST) {
      legs.push({
        path,
        from: toWorld(rotation, next),
        to: null,
        direction: toWorld(rotation, hit.bent),
        light: out,
        front: toWorld(rotation, normal)[2] > 0,
      });
    }
    light *= hit.reflected;
    at = next;
    d = hit.mirrored;
  }
  return legs;
}

export type Point = [number, number];

/** One patch of light of one colour, flat on the page. y points up. */
export interface Beam {
  colour: number;
  outline: Point[];
  /** Share of this colour's light, 0 to 1. */
  light: number;
  layer: 'inside' | 'front' | 'back';
  /** Middle of the beam once it has left the glass. */
  from: Point;
  direction: Point;
}

const RAYS_ACROSS = 9;
const WAVES = 3;
const BEAM_WIDTH = 0.036;
/** Longer than any page, in units of half the canvas. */
const FAR = 40;

/**
 * Sends a white beam at the prism. `widths` says how much of each colour's band is in the light,
 * from a single line at 0 to the whole band at 1.
 */
export function castLight(
  rotation: ArrayLike<number>,
  aim: Point,
  heading: Point,
  widths: number[]
): Beam[] {
  const beams: Beam[] = [];
  widths.forEach((width, colour) => {
    const [low, high] = [refractiveIndex(BANDS[colour]), refractiveIndex(BANDS[colour + 1])];
    const groups = new Map<string, Leg[]>();
    for (let w = 0; w < WAVES; w++) {
      const index = (low + high) / 2 + (high - low) * width * (w / (WAVES - 1) - 0.5);
      for (let r = 0; r < RAYS_ACROSS; r++) {
        const side = BEAM_WIDTH * (r / (RAYS_ACROSS - 1) - 0.5);
        const start: Vec3 = [
          aim[0] - heading[0] * 4 - heading[1] * side,
          aim[1] - heading[1] * 4 + heading[0] * side,
          0,
        ];
        for (const leg of traceRay(rotation, start, [heading[0], heading[1], 0], index)) {
          const key = leg.path + (leg.to ? 'i' : 'o');
          const group = groups.get(key);
          if (group) group.push(leg);
          else groups.set(key, [leg]);
        }
      }
    }
    for (const legs of groups.values()) {
      const corners: Point[] = [];
      const from: Point = [0, 0];
      const direction: Point = [0, 0];
      for (const leg of legs) {
        const flat = Math.hypot(leg.direction[0], leg.direction[1]);
        // Light that comes straight at the viewer draws no line on the page.
        if (!leg.to && flat < 0.08) continue;
        const end = leg.to ?? along(leg.from, leg.direction, FAR / flat);
        corners.push([leg.from[0], leg.from[1]], [end[0], end[1]]);
        from[0] += leg.from[0] / legs.length;
        from[1] += leg.from[1] / legs.length;
        direction[0] += leg.direction[0];
        direction[1] += leg.direction[1];
      }
      const outline = hull(corners);
      if (outline.length < 3) continue;
      beams.push({
        colour,
        outline,
        light: legs.reduce((sum, leg) => sum + leg.light, 0) / (WAVES * RAYS_ACROSS),
        layer: legs[0].to ? 'inside' : legs[0].front ? 'front' : 'back',
        from,
        direction,
      });
    }
  });
  return beams;
}

/** The outline of the solid as the viewer sees it. */
export function silhouette(rotation: ArrayLike<number>): Point[] {
  const corners = [
    [0, 2 * FACE],
    [2 * FACE * S, -FACE],
    [-2 * FACE * S, -FACE],
  ];
  return hull(
    corners.flatMap(([x, y]) =>
      [HALF_LENGTH, -HALF_LENGTH].map((z): Point => {
        const p = toWorld(rotation, [x, y, z]);
        return [p[0], p[1]];
      })
    )
  );
}

/** The smallest convex outline around the points. */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
